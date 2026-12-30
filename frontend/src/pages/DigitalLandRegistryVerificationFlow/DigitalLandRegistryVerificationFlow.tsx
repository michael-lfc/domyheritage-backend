import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileCheck2,
  FileText,
  Loader2,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import api from "../../services/api";

interface UserProfile {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface Property {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  property_description?: string;
  images?: unknown[];
  amenities?: unknown[];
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

interface VerificationDocument {
  id: string;
  document_type?: string;
  status?: string;
  created_at?: string;
}

interface VerificationStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
}

interface DocumentVerification {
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

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const unwrap = <T,>(response: ApiResponse<T> | T): T => {
  if (
    typeof response === "object" &&
    response !== null &&
    "data" in response
  ) {
    return (response as ApiResponse<T>).data as T;
  }

  return response as T;
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const extractQrCode = (value?: string) => {
  if (!value) return "";

  try {
    const url = new URL(value);
    const segments = url.pathname.split("/").filter(Boolean);

    return segments[segments.length - 1] || value;
  } catch {
    return value.split("/").filter(Boolean).pop() || value;
  }
};

const getInitials = (user?: UserProfile | null) => {
  if (!user) return "JD";

  const first = user.first_name?.charAt(0) || "";
  const last = user.last_name?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "JD";
};

const getDocumentStatus = (
  document?: PropertyDocument | null,
  verification?: VerificationStatus | null,
) => {
  if (document?.is_verified) return "verified";

  const matchingVerification = verification?.documents?.find(
    (item) =>
      item.id === document?.id ||
      item.document_type === document?.document_type,
  );

  if (matchingVerification?.status) {
    return matchingVerification.status.toLowerCase();
  }

  return "pending";
};

export default function DigitalLandRegistryVerificationFlow() {
  const navigate = useNavigate();
  const { id: routePropertyId, propertyId: routePropertyIdAlt } =
    useParams<{
      id?: string;
      propertyId?: string;
    }>();

  const propertyId = routePropertyId || routePropertyIdAlt || "";

  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<PropertyDocument[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<PropertyDocument | null>(null);
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus | null>(null);
  const [documentDetails, setDocumentDetails] =
    useState<PropertyDocument | null>(null);
  const [documentVerification, setDocumentVerification] =
    useState<DocumentVerification | null>(null);

  const [loading, setLoading] = useState(true);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        userResponse,
        notificationsResponse,
        verificationResponse,
      ] = await Promise.all([
        api<ApiResponse<UserProfile>>("/user/fetch-user"),
        api<ApiResponse<NotificationItem[] | NotificationItem>>(
          "/user/my-notifications",
        ),
        api<ApiResponse<VerificationStatus>>("/verification/my-status"),
      ]);

      const userData = unwrap<UserProfile>(userResponse);
      const notificationData = unwrap<
        NotificationItem[] | NotificationItem
      >(notificationsResponse);
      const verificationData =
        unwrap<VerificationStatus>(verificationResponse);

      setUser(userData);
      setVerificationStatus(verificationData);

      if (Array.isArray(notificationData)) {
        setNotifications(notificationData);
      } else if (notificationData && typeof notificationData === "object") {
        setNotifications([notificationData]);
      } else {
        setNotifications([]);
      }

      if (!propertyId) {
        return;
      }

      const [propertyResponse, documentsResponse] = await Promise.all([
        api<ApiResponse<Property>>(`/property/${propertyId}`),
        api<ApiResponse<{
          property_id?: string;
          property_title?: string;
          data?: PropertyDocument[];
          total?: number;
        }>>(`/document-vault/property/${propertyId}`),
      ]);

      const propertyData = unwrap<Property>(propertyResponse);
      const vaultData = unwrap<{
        property_id?: string;
        property_title?: string;
        data?: PropertyDocument[];
        total?: number;
      }>(documentsResponse);

      setProperty(propertyData);

      const propertyDocuments = Array.isArray(vaultData?.data)
        ? vaultData.data
        : [];

      setDocuments(propertyDocuments);

      const firstDocument = propertyDocuments[0] || null;
      setSelectedDocument(firstDocument);

      if (firstDocument?.id) {
        const documentResponse = await api<ApiResponse<PropertyDocument>>(
          `/document-vault/${firstDocument.id}`,
        );

        setDocumentDetails(unwrap<PropertyDocument>(documentResponse));
      }
    } catch (requestError) {
      console.error("Unable to load verification flow:", requestError);

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load verification information.",
      );
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void loadBaseData();
  }, [loadBaseData]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const activeDocument = documentDetails || selectedDocument;

  const documentStatus = useMemo(
    () => getDocumentStatus(activeDocument, verificationStatus),
    [activeDocument, verificationStatus],
  );

  const isDocumentVerified =
    documentStatus === "verified" || documentStatus === "approved";

  const isKycVerified =
    verificationStatus?.is_verified ||
    verificationStatus?.kyc_status?.toLowerCase() === "verified";

  const propertyTitle =
    property?.property_title ||
    activeDocument?.property?.property_title ||
    "Property Deed";

  const propertyAddress = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const qrCode = extractQrCode(activeDocument?.qr_code);

  const handleSelectDocument = async (document: PropertyDocument) => {
    setSelectedDocument(document);
    setDocumentVerification(null);
    setVerificationLoading(false);

    if (!document.id) return;

    setDocumentLoading(true);

    try {
      const response = await api<ApiResponse<PropertyDocument>>(
        `/document-vault/${document.id}`,
      );

      setDocumentDetails(unwrap<PropertyDocument>(response));
    } catch (requestError) {
      console.error("Unable to load document:", requestError);
      setDocumentDetails(document);
    } finally {
      setDocumentLoading(false);
    }
  };

  const handleVerifyDocument = async () => {
    if (!qrCode) {
      setError("This document does not contain a QR verification code.");
      return;
    }

    setVerificationLoading(true);
    setError("");

    try {
      const response = await api<ApiResponse<DocumentVerification>>(
        `/document-vault/verify/${encodeURIComponent(qrCode)}`,
      );

      setDocumentVerification(unwrap<DocumentVerification>(response));
    } catch (requestError) {
      console.error("Document verification failed:", requestError);

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to authenticate this document.",
      );
    } finally {
      setVerificationLoading(false);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!notificationId) return;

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
      console.error("Unable to mark notification as read:", requestError);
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
      console.error(
        "Unable to mark all notifications as read:",
        requestError,
      );
    }
  };

  const copyQrCode = async () => {
    if (!qrCode) return;

    try {
      await navigator.clipboard.writeText(qrCode);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch (copyError) {
      console.error("Unable to copy QR code:", copyError);
    }
  };

  const timeline = [
    {
      title: "Document Submission",
      description: isDocumentVerified
        ? "Document verified successfully"
        : "Document submitted to the verification vault",
      complete: Boolean(activeDocument),
      active: !activeDocument,
    },
    {
      title: "AI Legal Audit",
      description: isKycVerified
        ? "Identity and KYC verification completed"
        : "Verification checks are being processed",
      complete: Boolean(isKycVerified),
      active: Boolean(activeDocument) && !isKycVerified,
    },
    {
      title: "Blockchain Minting",
      description:
        "Registry processing is represented by the current verification flow",
      complete: false,
      active: Boolean(activeDocument) && isKycVerified,
    },
    {
      title: "Final Registry Confirmation",
      description: "Final confirmation will appear when supported by the registry",
      complete: false,
      active: false,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 font-bold tracking-tight text-[#00366c]"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-sm font-extrabold text-white">
              D
            </div>
            <span className="hidden sm:block text-lg">DomyHeritage</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((current) => !current)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell size={20} />

                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#D4A017] px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Notifications
                      </p>
                      <p className="text-xs text-slate-500">
                        {unreadCount} unread
                      </p>
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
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
                          onClick={() => {
                            if (!notification.is_read) {
                              void markNotificationRead(notification.id);
                            }
                          }}
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !notification.is_read ? "bg-blue-50/50" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                notification.is_read
                                  ? "bg-slate-300"
                                  : "bg-[#D4A017]"
                              }`}
                            />

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900">
                                {notification.title || "Notification"}
                              </p>
                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {notification.message || "No message."}
                              </p>
                              {notification.created_at && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {formatDate(notification.created_at)}
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden h-9 w-px bg-slate-200 sm:block" />

            <div className="hidden items-center gap-2 sm:flex">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={`${user.first_name || ""} ${user.last_name || ""}`}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                  {getInitials(user)}
                </div>
              )}

              <div className="hidden lg:block">
                <p className="text-xs font-semibold text-slate-900">
                  {user
                    ? `${user.first_name || ""} ${
                        user.last_name || ""
                      }`.trim() || "User"
                    : "User"}
                </p>
                <p className="text-[10px] text-slate-500">
                  {user?.role || "User"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 sm:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 sm:hidden">
            <div className="mb-4 flex items-center gap-3">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                  {getInitials(user)}
                </div>
              )}

              <div>
                <p className="font-semibold">
                  {user
                    ? `${user.first_name || ""} ${
                        user.last_name || ""
                      }`.trim() || "User"
                    : "User"}
                </p>
                <p className="text-xs text-slate-500">
                  {user?.email || ""}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard"
              className="block rounded-xl px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => setMobileMenuOpen(false)}
            >
              Dashboard
            </Link>

            <Link
              to="/investment"
              className="block rounded-xl px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => setMobileMenuOpen(false)}
            >
              Investments
            </Link>

            <Link
              to="/profile"
              className="block rounded-xl px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => setMobileMenuOpen(false)}
            >
              Profile
            </Link>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#00366c]"
          >
            <ArrowLeft size={18} />
            Back to Assets
          </button>

          {propertyId && (
            <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500 sm:block">
              Property ID: {propertyId}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <X size={18} className="mt-0.5 shrink-0" />
            <div className="flex-1">{error}</div>
            <button
              type="button"
              onClick={() => setError("")}
              className="font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {!propertyId && !loading && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            No property ID was supplied to this verification page. Property
            and document information cannot be loaded until the page is opened
            with a valid property ID.
          </div>
        )}

        <div className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#D4A017]">
            Digital Land Registry
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl lg:text-4xl">
            Verification Flow
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">
            Track your property document verification and authenticate the
            registered document directly from the DomyHeritage document vault.
          </p>
        </div>

        {loading ? (
          <div className="flex min-h-[420px] items-center justify-center rounded-3xl border border-slate-200 bg-white">
            <div className="text-center">
              <Loader2
                size={32}
                className="mx-auto animate-spin text-[#00366c]"
              />
              <p className="mt-4 text-sm font-semibold text-slate-700">
                Preparing for DomyHeritage
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Loading your verification information...
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="space-y-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Property Deed
                    </p>

                    <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
                      {propertyTitle}
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                      {propertyAddress ||
                        activeDocument?.property?.city ||
                        "Property location unavailable"}
                    </p>
                  </div>

                  <div
                    className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                      isDocumentVerified
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {isDocumentVerified ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <Loader2 size={15} />
                    )}
                    {isDocumentVerified ? "Verified" : "Verification Pending"}
                  </div>
                </div>

                {property && (
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Type
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {property.property_type || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Status
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {property.status || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Verification
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {property.is_verified ? "Verified" : "Pending"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        KYC
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {verificationStatus?.kyc_status || "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {documents.length > 0 && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-slate-900">
                        Verification Documents
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Select a document to inspect its vault record.
                      </p>
                    </div>

                    <FileText size={22} className="text-[#00366c]" />
                  </div>

                  <div className="space-y-3">
                    {documents.map((document) => {
                      const selected = selectedDocument?.id === document.id;
                      const status = getDocumentStatus(
                        document,
                        verificationStatus,
                      );

                      return (
                        <button
                          key={document.id}
                          type="button"
                          onClick={() => void handleSelectDocument(document)}
                          className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${
                            selected
                              ? "border-[#00366c] bg-blue-50/50"
                              : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#00366c]">
                            <FileText size={19} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {document.document_name || "Document"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {document.document_type || "Document"} ·{" "}
                              {formatDate(document.created_at)}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                              status === "verified" || status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {status}
                          </span>

                          <ChevronRight
                            size={17}
                            className="shrink-0 text-slate-400"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-7">
                  <h2 className="font-bold text-slate-900">
                    Verification Timeline
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Current progress based on your property, document vault,
                    and KYC status.
                  </p>
                </div>

                <div className="relative">
                  <div className="absolute bottom-6 left-[17px] top-6 w-px bg-slate-200" />

                  <div className="space-y-7">
                    {timeline.map((step, index) => (
                      <div key={step.title} className="relative flex gap-4">
                        <div
                          className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-4 border-white ${
                            step.complete
                              ? "bg-emerald-500 text-white"
                              : step.active
                                ? "bg-[#00366c] text-white"
                                : "bg-slate-200 text-slate-400"
                          }`}
                        >
                          {step.complete ? (
                            <Check size={15} strokeWidth={3} />
                          ) : (
                            <span className="text-[11px] font-bold">
                              {index + 1}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 pt-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={`text-sm font-bold ${
                                step.active || step.complete
                                  ? "text-slate-900"
                                  : "text-slate-400"
                              }`}
                            >
                              {step.title}
                            </h3>

                            {step.active && (
                              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#00366c]">
                                Active
                              </span>
                            )}

                            {step.complete && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                                Complete
                              </span>
                            )}
                          </div>

                          <p
                            className={`mt-1 text-xs leading-5 ${
                              step.active || step.complete
                                ? "text-slate-500"
                                : "text-slate-400"
                            }`}
                          >
                            {step.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {activeDocument && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                  <div className="mb-6 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Document Vault
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        {activeDocument.document_name || "Document Details"}
                      </h2>
                    </div>

                    {documentLoading && (
                      <Loader2
                        size={20}
                        className="animate-spin text-[#00366c]"
                      />
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Document Type
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {activeDocument.document_type || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Uploaded
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {formatDate(activeDocument.created_at)}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Document ID
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-slate-700">
                        {activeDocument.id}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        QR Code
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <p className="min-w-0 flex-1 truncate font-mono text-xs text-slate-700">
                          {qrCode || "Unavailable"}
                        </p>

                        {qrCode && (
                          <button
                            type="button"
                            onClick={() => void copyQrCode()}
                            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-[#00366c]"
                            aria-label="Copy QR code"
                          >
                            {copied ? (
                              <Check size={15} />
                            ) : (
                              <Copy size={15} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {activeDocument.document_url && (
                    <a
                      href={activeDocument.document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
                    >
                      Open document
                      <ChevronRight size={16} />
                    </a>
                  )}
                </div>
              )}
            </section>

            <aside className="space-y-6">
              <div className="rounded-3xl bg-[#00366c] p-6 text-white shadow-sm sm:p-7">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-200">
                      Verification Status
                    </p>

                    <h2 className="mt-2 text-2xl font-bold">
                      {isDocumentVerified
                        ? "Document Verified"
                        : "Verification In Progress"}
                    </h2>
                  </div>

                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                    <ShieldCheck size={24} />
                  </div>
                </div>

                <div className="mt-7 rounded-2xl bg-white/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-blue-100">
                      Document authentication
                    </span>
                    <span className="text-sm font-bold">
                      {isDocumentVerified ? "Verified" : "Pending"}
                    </span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#D4A017] transition-all"
                      style={{
                        width: isDocumentVerified ? "100%" : "65%",
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleVerifyDocument()}
                  disabled={!qrCode || verificationLoading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verificationLoading ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={17} />
                      VIEW SEAL AUTHENTICATION
                    </>
                  )}
                </button>

                {!qrCode && (
                  <p className="mt-2 text-center text-[10px] text-blue-200">
                    QR authentication is unavailable for this document.
                  </p>
                )}
              </div>

              {documentVerification && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        documentVerification.verified
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-red-50 text-red-600"
                      }`}
                    >
                      {documentVerification.verified ? (
                        <CheckCircle2 size={21} />
                      ) : (
                        <X size={21} />
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {documentVerification.verified
                          ? "Seal Authenticated"
                          : "Authentication Failed"}
                      </p>
                      <p className="text-xs text-slate-500">
                        Live document verification result
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs text-slate-500">
                        Admin verified
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {documentVerification.is_admin_verified
                          ? "Yes"
                          : "No"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs text-slate-500">Document</span>
                      <span className="text-right text-xs font-bold text-slate-800">
                        {documentVerification.document_name || "—"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs text-slate-500">Uploaded</span>
                      <span className="text-xs font-bold text-slate-800">
                        {formatDate(documentVerification.uploaded_at)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h3 className="font-bold text-slate-900">Trust Indicators</h3>

                <div className="mt-5 space-y-3">
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <FileCheck2 size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800">
                        DOCUMENT
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isDocumentVerified ? "Verified" : "Pending verification"}
                      </p>
                    </div>

                    {isDocumentVerified && (
                      <CheckCircle2
                        size={17}
                        className="text-emerald-500"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <ShieldCheck size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800">
                        KYC
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {verificationStatus?.kyc_status || "Pending"}
                      </p>
                    </div>

                    {isKycVerified && (
                      <CheckCircle2
                        size={17}
                        className="text-emerald-500"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#D4A017]">
                      <ShieldCheck size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800">
                        SECURITY
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Protected verification flow
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {verificationStatus && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="font-bold text-slate-900">
                    Verification Details
                  </h3>

                  <div className="mt-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">KYC</span>
                      <span className="text-xs font-bold capitalize text-slate-800">
                        {verificationStatus.kyc_status || "Pending"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        BVN verification
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          verificationStatus.bvn_verified
                            ? "text-emerald-600"
                            : "text-slate-500"
                        }`}
                      >
                        {verificationStatus.bvn_verified
                          ? "Verified"
                          : "Pending"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        NIN verification
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          verificationStatus.nin_verified
                            ? "text-emerald-600"
                            : "text-slate-500"
                        }`}
                      >
                        {verificationStatus.nin_verified
                          ? "Verified"
                          : "Pending"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        Documents
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {verificationStatus.documents?.length || 0}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <Link
            to="/"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-medium text-slate-500"
          >
            <span className="text-base">⌂</span>
            Home
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-medium text-slate-500"
          >
            <span className="text-base">⌕</span>
            Explore
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-medium text-slate-500"
          >
            <span className="text-base">◈</span>
            Invest
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-medium text-slate-500"
          >
            <span className="text-base">◉</span>
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl bg-blue-50 px-2 py-2 text-[10px] font-bold text-[#00366c]"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt=""
                className="h-4 w-4 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00366c] text-[7px] text-white">
                {getInitials(user).charAt(0)}
              </span>
            )}
            Profile
          </Link>
        </div>
      </nav>
    </div>
  );
}
