import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileCheck2,
  FileText,
  Home,
  Loader2,
  LockKeyhole,
  Menu,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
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
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at: string;
}

interface PropertyImage {
  id?: string;
  image_url?: string;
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
  is_verified?: boolean;
  availability_status?: string;
  images?: PropertyImage[];
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
}

interface VerificationDocument {
  id: string;
  document_type?: string;
  document_url?: string;
  status?: string;
  created_at?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
  };
}

interface VaultDocument {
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
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface PropertyListResponse {
  data?: Property[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

interface PropertyFetchResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: PropertyListResponse;
  };
}

interface VaultPropertyResponse {
  property_id?: string;
  property_title?: string;
  data?: VaultDocument[];
  total?: number;
}

const formatCurrency = (
  price?: string | number,
  currency?: string,
): string => {
  if (price === undefined || price === null || price === "") {
    return "Price unavailable";
  }

  const numericPrice = Number(price);

  if (Number.isNaN(numericPrice)) {
    return `${currency || ""} ${price}`.trim();
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency || ""} ${numericPrice.toLocaleString()}`.trim();
  }
};

const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getInitials = (profile?: UserProfile | null) => {
  const first = profile?.first_name?.charAt(0) || "";
  const last = profile?.last_name?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "AD";
};

const getAvatar = (profile?: UserProfile | null) => {
  if (!profile?.avatar) return null;

  return profile.avatar;
};

const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const DigitalLandRegistry = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [pendingVerifications, setPendingVerifications] = useState<
    VerificationDocument[]
  >([]);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(
    null,
  );
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<VerificationDocument | null>(null);

  const [registrySearch, setRegistrySearch] = useState("");
  const [processHalted, setProcessHalted] = useState(false);
  const [approved, setApproved] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showDocumentPanel, setShowDocumentPanel] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [processingDocument, setProcessingDocument] = useState(false);

  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const loadInitialData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        profileResponse,
        notificationResponse,
        propertyResponse,
        pendingResponse,
      ] = await Promise.all([
        api<ApiResponse<UserProfile>>("/user/fetch-user"),
        api<ApiResponse<NotificationItem[]>>(
          "/user/my-notifications",
        ),
        api<PropertyFetchResponse>(
          "/property/fetch-property?page=1&limit=50&order=desc",
        ),
        api<VerificationDocument[] | ApiResponse<VerificationDocument[]>>(
          "/verification/pending",
        ),
      ]);

      setProfile(profileResponse?.data || null);

      const notificationData = notificationResponse?.data;

      if (Array.isArray(notificationData)) {
        setNotifications(notificationData);
      } else if (notificationData) {
        setNotifications([notificationData]);
      } else {
        setNotifications([]);
      }

      const propertyData = propertyResponse?.data?.data?.data;

      if (Array.isArray(propertyData)) {
        setProperties(propertyData);
      } else {
        setProperties([]);
      }

      const pendingData = Array.isArray(pendingResponse)
        ? pendingResponse
        : pendingResponse?.data || [];

      setPendingVerifications(pendingData);
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to load the digital land registry.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInitialData();
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const filteredProperties = useMemo(() => {
    const query = registrySearch.trim().toLowerCase();

    if (!query) {
      return properties;
    }

    return properties.filter((property) =>
      [
        property.id,
        property.property_title,
        property.address,
        property.city,
        property.state,
        property.country,
        property.property_type,
        property.property_category,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [properties, registrySearch]);

  const currentProperty =
    selectedProperty ||
    filteredProperties[0] ||
    properties[0] ||
    null;

  const currentVerification =
    selectedDocument ||
    pendingVerifications[0] ||
    null;

  const currentDocument = documents[0] || null;

  const loadPropertyDetails = async (property: Property) => {
    setSelectedProperty(property);
    setLoadingDocuments(true);
    setDocuments([]);
    setActionMessage("");

    try {
      const response = await api<ApiResponse<Property>>(
        `/property/${property.id}`,
      );

      if (response?.data) {
        setSelectedProperty(response.data);
      }

      const vaultResponse = await api<ApiResponse<VaultPropertyResponse>>(
        `/document-vault/property/${property.id}`,
      );

      const vaultData = vaultResponse?.data;

      if (vaultData?.data) {
        setDocuments(vaultData.data);
      } else {
        setDocuments([]);
      }

      setShowDocumentPanel(true);
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to load property verification documents.",
        ),
      );
    } finally {
      setLoadingDocuments(false);
    }
  };

  const markNotificationAsRead = async (notification: NotificationItem) => {
    if (notification.is_read) return;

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
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to mark notification as read.",
        ),
      );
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

      setActionMessage("All notifications marked as read.");
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to mark notifications as read.",
        ),
      );
    }
  };

  const verifyDocument = async (documentId: string) => {
    setProcessingDocument(true);
    setActionMessage("");

    try {
      await api(`/document-vault/${documentId}/verify`, {
        method: "PATCH",
      });

      setDocuments((current) =>
        current.map((document) =>
          document.id === documentId
            ? { ...document, is_verified: true }
            : document,
        ),
      );

      setPendingVerifications((current) =>
        current.filter((document) => document.id !== documentId),
      );

      setActionMessage("Document verified successfully.");
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to verify the document.",
        ),
      );
    } finally {
      setProcessingDocument(false);
    }
  };

  const approveVerification = async (documentId: string) => {
    setProcessingDocument(true);
    setActionMessage("");

    try {
      await api(`/verification/document/${documentId}/approve`, {
        method: "PATCH",
      });

      setApproved(true);

      setPendingVerifications((current) =>
        current.filter((document) => document.id !== documentId),
      );

      setActionMessage("Approval recorded successfully.");
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to approve the verification document.",
        ),
      );
    } finally {
      setProcessingDocument(false);
    }
  };

  const rejectVerification = async (documentId: string) => {
    setProcessingDocument(true);
    setActionMessage("");

    try {
      await api(`/verification/document/${documentId}/reject`, {
        method: "PATCH",
      });

      setApproved(false);

      setPendingVerifications((current) =>
        current.filter((document) => document.id !== documentId),
      );

      setActionMessage("Verification document rejected.");
    } catch (requestError) {
      setActionMessage(
        getApiErrorMessage(
          requestError,
          "Unable to reject the verification document.",
        ),
      );
    } finally {
      setProcessingDocument(false);
    }
  };

  const refreshRegistry = async () => {
    await loadInitialData();

    if (currentProperty) {
      await loadPropertyDetails(currentProperty);
    }
  };

  const registryId =
    currentProperty?.id || currentVerification?.id || "DLD-7F93-3B9A";

  const propertyTitle =
    currentProperty?.property_title || "Digital Land Registry Record";

  const propertyLocation = [
    currentProperty?.city,
    currentProperty?.state,
    currentProperty?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const documentVerified =
    currentDocument?.is_verified ||
    currentVerification?.status?.toLowerCase() === "approved";

  const currentStep = approved
    ? 4
    : documentVerified
      ? 2
      : currentVerification
        ? 2
        : 1;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-200 bg-white">
        <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 text-sm font-semibold text-[#00366c]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <Home size={18} />
            </span>
            <span className="hidden sm:block">DomyHeritage</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotifications((value) => !value)}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <Link
              to="/security"
              className="hidden h-10 items-center justify-center rounded-xl px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:flex"
            >
              <ShieldCheck size={18} />
            </Link>

            <Link
              to="/settings"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100"
              aria-label="Settings"
            >
              <Settings size={19} />
            </Link>

            <div className="ml-1 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-xs font-bold text-white">
              {getAvatar(profile) ? (
                <img
                  src={getAvatar(profile) || ""}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </div>
          </div>
        </div>
      </header>

      {showNotifications && (
        <div className="fixed right-4 top-20 z-50 w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">
                {unreadCount} unread notification
                {unreadCount === 1 ? "" : "s"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={17} />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                No notifications available.
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => void markNotificationAsRead(notification)}
                  className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    notification.is_read ? "" : "bg-blue-50/50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                        notification.is_read
                          ? "bg-slate-300"
                          : "bg-[#00366c]"
                      }`}
                    />

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">
                        {notification.title}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {notification.message}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatDate(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {notifications.length > 0 && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsAsRead()}
              className="w-full px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
            >
              Mark all as read
            </button>
          )}
        </div>
      )}

      <aside className="fixed bottom-0 left-0 top-16 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-full flex-col px-4 py-5">
          <div className="mb-6 px-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Administration
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Property Registry
            </p>
          </div>

          <nav className="space-y-1">
            <Link
              to="/admin"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <User size={17} />
              User Management
            </Link>

            <div className="flex items-center gap-3 rounded-xl bg-[#00366c] px-3 py-2.5 text-sm font-semibold text-white">
              <FileCheck2 size={17} />
              Property Verification
            </div>

            <Link
              to="/transactions"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <FileText size={17} />
              Financial Oversight
            </Link>

            <Link
              to="/ai-assistant"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <ShieldCheck size={17} />
              AI Governance
            </Link>

            <Link
              to="/security"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <LockKeyhole size={17} />
              Security Logs
            </Link>

            <Link
              to="/help"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <Circle size={17} />
              Help Center
            </Link>
          </nav>

          <div className="mt-auto rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700">
              Signed in as
            </p>
            <p className="mt-1 truncate text-sm text-slate-900">
              {profile
                ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
                  profile.email ||
                  "Administrator"
                : "Administrator"}
            </p>
            <p className="mt-1 text-[11px] capitalize text-slate-500">
              {profile?.role || "admin"}
            </p>
          </div>
        </div>
      </aside>

      <main className="min-h-screen pt-16 lg:pl-64">
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link to="/" className="hover:text-[#00366c]">
              Home
            </Link>
            <ChevronRight size={13} />
            <span className="font-medium text-slate-800">Registry</span>
          </div>

          <div className="mb-8 flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#00366c]">
                  Digital Land Registry
                </span>
                {profile?.is_verified && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold text-emerald-700">
                    <CheckCircle2 size={12} />
                    Verified Admin
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Property Verification Command Center
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Review property records, inspect submitted title documents,
                and complete the documented verification workflow.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void refreshRegistry()}
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
              Refresh Registry
            </button>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <XCircle className="mt-0.5 shrink-0" size={18} />
              <div className="flex-1">
                <p className="font-semibold">Registry data unavailable</p>
                <p className="mt-1">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError("")}
                className="rounded-lg p-1 hover:bg-red-100"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {actionMessage && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-[#00366c]">
              <span>{actionMessage}</span>
              <button
                type="button"
                onClick={() => setActionMessage("")}
                className="rounded-lg p-1 hover:bg-blue-100"
              >
                <X size={15} />
              </button>
            </div>
          )}

          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={registrySearch}
                  onChange={(event) =>
                    setRegistrySearch(event.target.value)
                  }
                  placeholder="Search property title, ID, city or address..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:bg-white focus:ring-4 focus:ring-[#00366c]/10"
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded-lg bg-slate-100 px-3 py-2 font-medium">
                  {filteredProperties.length} visible
                </span>
                <span className="rounded-lg bg-amber-50 px-3 py-2 font-medium text-amber-700">
                  {pendingVerifications.length} pending
                </span>
              </div>
            </div>
          </section>

          {loading ? (
            <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <div className="text-center">
                <Loader2
                  size={32}
                  className="mx-auto animate-spin text-[#00366c]"
                />
                <p className="mt-4 text-sm font-semibold text-slate-700">
                  Preparing for DomyHeritage
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Loading registry records and verification data...
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                          Verification workflow
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-slate-950">
                          Registry Verification
                        </h2>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          {currentVerification?.status || "Pending Verification"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-7">
                      <div className="relative grid grid-cols-4 gap-2">
                        <div className="absolute left-[8%] right-[8%] top-5 h-px bg-slate-200" />

                        {[
                          {
                            number: 1,
                            title: "Document Submission & Parsing",
                            status:
                              currentStep >= 1 ? "complete" : "pending",
                          },
                          {
                            number: 2,
                            title: "AI Legal & Compliance Audit",
                            status:
                              currentStep >= 2
                                ? currentStep > 2
                                  ? "complete"
                                  : "active"
                                : "pending",
                          },
                          {
                            number: 3,
                            title: "Land Registry Gateway",
                            status:
                              currentStep >= 3 ? "active" : "pending",
                          },
                          {
                            number: 4,
                            title: "Blockchain Minting",
                            status:
                              currentStep >= 4 ? "complete" : "pending",
                          },
                        ].map((step) => (
                          <div
                            key={step.number}
                            className="relative z-10 flex flex-col items-center text-center"
                          >
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-full border-4 border-white text-xs font-bold shadow-sm ${
                                step.status === "complete"
                                  ? "bg-emerald-500 text-white"
                                  : step.status === "active"
                                    ? "bg-[#00366c] text-white"
                                    : "bg-slate-200 text-slate-500"
                              }`}
                            >
                              {step.status === "complete" ? (
                                <CheckCircle2 size={17} />
                              ) : (
                                step.number
                              )}
                            </div>

                            <p className="mt-3 max-w-[130px] text-[10px] font-semibold leading-4 text-slate-600 sm:text-xs">
                              {step.title}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_1.1fr]">
                    <div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                            Verification record
                          </p>
                          <h3 className="mt-1 font-bold text-slate-900">
                            {propertyTitle}
                          </h3>
                        </div>

                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                          {registryId.slice(0, 12)}
                        </span>
                      </div>

                      <div className="mt-5 space-y-3">
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Registry ID
                          </p>
                          <p className="mt-1 break-all font-mono text-sm font-semibold text-slate-800">
                            {registryId}
                          </p>
                        </div>

                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Location
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">
                            {propertyLocation || "Location unavailable"}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Asset Type
                            </p>
                            <p className="mt-1 text-sm font-semibold text-slate-800">
                              {currentProperty?.property_type || "Property"}
                            </p>
                          </div>

                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Value
                            </p>
                            <p className="mt-1 text-sm font-semibold text-slate-800">
                              {formatCurrency(
                                currentProperty?.price,
                                currentProperty?.currency,
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        {currentProperty && (
                          <button
                            type="button"
                            onClick={() =>
                              void loadPropertyDetails(currentProperty)
                            }
                            className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#002b56]"
                          >
                            <FileText size={15} />
                            Inspect Documents
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setProcessHalted((value) => !value)
                          }
                          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                            processHalted
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                          }`}
                        >
                          {processHalted ? (
                            <PlayCircle size={15} />
                          ) : (
                            <PauseCircle size={15} />
                          )}
                          {processHalted ? "Resume Process" : "Halt Process"}
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                            Verification stream
                          </p>
                          <h3 className="mt-1 text-sm font-bold">
                            Audit Activity
                          </h3>
                        </div>

                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            processHalted
                              ? "bg-amber-400"
                              : "animate-pulse bg-emerald-400"
                          }`}
                        />
                      </div>

                      <div className="mt-5 space-y-4">
                        <div className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                          <div>
                            <p className="text-xs font-semibold text-slate-200">
                              Document Submission & Parsing
                            </p>
                            <p className="mt-1 text-[10px] text-slate-500">
                              {currentDocument?.document_name ||
                                currentVerification?.document_type ||
                                "Title deed document"}{" "}
                              detected
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#ffc641]" />
                          <div>
                            <p className="text-xs font-semibold text-slate-200">
                              AI Legal & Compliance Audit
                            </p>
                            <p className="mt-1 text-[10px] text-slate-500">
                              Verification record under review
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-600" />
                          <div>
                            <p className="text-xs font-semibold text-slate-400">
                              Land Registry Gateway
                            </p>
                            <p className="mt-1 text-[10px] text-slate-600">
                              Awaiting documented backend workflow
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-600" />
                          <div>
                            <p className="text-xs font-semibold text-slate-400">
                              Blockchain Minting
                            </p>
                            <p className="mt-1 text-[10px] text-slate-600">
                              No documented minting API available
                            </p>
                          </div>
                        </div>
                      </div>

                      {processHalted && (
                        <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-xs text-amber-300">
                          Verification process is paused locally. The current
                          backend API set does not provide a halt/resume
                          endpoint.
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                <aside className="space-y-6">
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                          Pending queue
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-slate-950">
                          Verification Requests
                        </h2>
                      </div>

                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                        {pendingVerifications.length}
                      </span>
                    </div>

                    <div className="mt-5 space-y-2">
                      {pendingVerifications.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
                          <CheckCircle2
                            size={24}
                            className="mx-auto text-emerald-500"
                          />
                          <p className="mt-2 text-sm font-semibold text-slate-700">
                            No pending verifications
                          </p>
                        </div>
                      ) : (
                        pendingVerifications.slice(0, 5).map((verification) => (
                          <button
                            key={verification.id}
                            type="button"
                            onClick={() => {
                              setSelectedDocument(verification);
                              setApproved(false);
                              setActionMessage("");
                            }}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              currentVerification?.id === verification.id
                                ? "border-[#00366c] bg-[#00366c]/5"
                                : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-800">
                                  {verification.document_type ||
                                    "Verification document"}
                                </p>
                                <p className="mt-1 truncate text-[10px] text-slate-500">
                                  {verification.user?.first_name || ""}{" "}
                                  {verification.user?.last_name || ""}
                                </p>
                              </div>

                              <ChevronRight
                                size={15}
                                className="shrink-0 text-slate-400"
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between">
                              <span className="font-mono text-[9px] text-slate-400">
                                {verification.id.slice(0, 12)}
                              </span>
                              <span className="text-[9px] font-semibold text-amber-600">
                                {verification.status || "pending"}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                          Registry record
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-slate-950">
                          Property
                        </h2>
                      </div>

                      <Home size={18} className="text-[#00366c]" />
                    </div>

                    <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white">
                          <Home size={19} />
                        </div>

                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900">
                            {propertyTitle}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {propertyLocation || "Location unavailable"}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-white p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-400">
                            Status
                          </p>
                          <p className="mt-1 text-xs font-semibold text-amber-700">
                            {approved
                              ? "Approved"
                              : currentProperty?.is_verified
                                ? "Verified"
                                : "Pending Verification"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-white p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-400">
                            Value
                          </p>
                          <p className="mt-1 text-xs font-semibold text-slate-800">
                            {formatCurrency(
                              currentProperty?.price,
                              currentProperty?.currency,
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                </aside>
              </div>

              <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Registry action
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-950">
                      Verification Decision
                    </h2>
                  </div>

                  {approved && (
                    <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                      <CheckCircle2 size={14} />
                      Approval Recorded
                    </span>
                  )}
                </div>

                <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div>
                    <p className="text-sm leading-6 text-slate-500">
                      {currentVerification
                        ? `Verification document ${currentVerification.id} is currently ${
                            currentVerification.status || "pending"
                          }. Review the property and document records before recording a decision.`
                        : "Select a pending verification request to review and record a decision."}
                    </p>

                    {currentVerification?.document_url && (
                      <a
                        href={currentVerification.document_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        <FileText size={14} />
                        Open submitted document
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        !currentVerification ||
                        processingDocument ||
                        approved
                      }
                      onClick={() =>
                        currentVerification &&
                        void approveVerification(currentVerification.id)
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#002b56] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {processingDocument ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      {approved ? "Approved" : "Force Approval"}
                    </button>

                    <button
                      type="button"
                      disabled={!currentVerification || processingDocument}
                      onClick={() =>
                        currentVerification &&
                        void rejectVerification(currentVerification.id)
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <XCircle size={15} />
                      Reject
                    </button>
                  </div>
                </div>
              </section>

              {filteredProperties.length > 0 && (
                <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 p-5 sm:p-6">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Property records
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-950">
                      Registry Properties
                    </h2>
                  </div>

                  <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
                    {filteredProperties.slice(0, 9).map((property) => {
                      const isSelected =
                        currentProperty?.id === property.id;

                      return (
                        <button
                          key={property.id}
                          type="button"
                          onClick={() => void loadPropertyDetails(property)}
                          className={`rounded-2xl border p-4 text-left transition ${
                            isSelected
                              ? "border-[#00366c] bg-[#00366c]/5"
                              : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-slate-900">
                                {property.property_title ||
                                  "Untitled property"}
                              </h3>
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {[
                                  property.city,
                                  property.state,
                                  property.country,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "Location unavailable"}
                              </p>
                            </div>

                            {property.is_verified ? (
                              <CheckCircle2
                                size={17}
                                className="shrink-0 text-emerald-500"
                              />
                            ) : (
                              <Circle
                                size={17}
                                className="shrink-0 text-amber-500"
                              />
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">
                              {formatCurrency(
                                property.price,
                                property.currency,
                              )}
                            </span>

                            <span className="text-[10px] font-semibold text-[#00366c]">
                              Inspect →
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      {showDocumentPanel && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-6">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Document vault
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-950">
                  Property Documents
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowDocumentPanel(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[calc(90vh-80px)] overflow-y-auto p-5 sm:p-6">
              {loadingDocuments ? (
                <div className="py-16 text-center">
                  <Loader2
                    size={28}
                    className="mx-auto animate-spin text-[#00366c]"
                  />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Loading property documents...
                  </p>
                </div>
              ) : documents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
                  <FileText
                    size={30}
                    className="mx-auto text-slate-300"
                  />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No documents found
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    No document-vault records are associated with this
                    property.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((document) => (
                    <div
                      key={document.id}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                            <FileText size={19} />
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {document.document_name ||
                                document.document_type ||
                                "Property document"}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              Type:{" "}
                              {document.document_type || "Not specified"}
                            </p>

                            <p className="mt-1 font-mono text-[9px] text-slate-400">
                              ID: {document.id}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              document.is_verified
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {document.is_verified
                              ? "Verified"
                              : "Pending Verification"}
                          </span>

                          {document.document_url && (
                            <a
                              href={document.document_url}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              View
                            </a>
                          )}

                          {!document.is_verified && (
                            <button
                              type="button"
                              disabled={processingDocument}
                              onClick={() =>
                                void verifyDocument(document.id)
                              }
                              className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#002b56] disabled:opacity-50"
                            >
                              {processingDocument ? (
                                <Loader2
                                  size={13}
                                  className="animate-spin"
                                />
                              ) : (
                                <ShieldCheck size={13} />
                              )}
                              Verify
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-400">
                            Created
                          </p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            {formatDate(document.created_at)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-400">
                            Property
                          </p>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                            {document.property?.property_title ||
                              currentProperty?.property_title ||
                              "—"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-400">
                            QR Verification
                          </p>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                            {document.qr_code ? "Available" : "Unavailable"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {currentDocument && !currentDocument.is_verified && (
                <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                  <div className="flex gap-3">
                    <ShieldCheck
                      size={18}
                      className="mt-0.5 shrink-0 text-[#00366c]"
                    />
                    <div>
                      <p className="text-sm font-bold text-[#00366c]">
                        Document verification available
                      </p>
                      <p className="mt-1 text-xs leading-5 text-blue-800/70">
                        The documented document-vault verification endpoint
                        can be used to record verification for this property
                        document.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-30 lg:hidden">
        <button
          type="button"
          onClick={() => setShowNotifications((value) => !value)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00366c] text-white shadow-xl"
          aria-label="Open notifications"
        >
          <Menu size={20} />
        </button>
      </div>
    </div>
  );
};

export default DigitalLandRegistry;
