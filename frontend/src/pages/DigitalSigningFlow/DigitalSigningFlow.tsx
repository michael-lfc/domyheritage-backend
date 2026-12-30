import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Info,
  LockKeyhole,
  Menu,
  Bell,
  PenLine,
  ShieldCheck,
  Verified,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import api from "../../services/api";

type ChecklistItem = {
  id: number;
  title: string;
  description: string;
  done: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
};

type Notification = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type DocumentRecord = {
  id?: string;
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

type PropertyRecord = {
  id?: string;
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
  images?: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
};

type TransactionRecord = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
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
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

type VerificationStatus = {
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
};

const initialChecklist: ChecklistItem[] = [
  {
    id: 1,
    title: "Party Verification",
    description: "Confirm signer identity and verification status",
    done: false,
  },
  {
    id: 2,
    title: "Price Acceptance",
    description: "Review and accept the transaction amount",
    done: false,
  },
  {
    id: 3,
    title: "Initial Clause 4.2",
    description: "Possession & Delivery",
    done: false,
  },
  {
    id: 4,
    title: "Initial Addendum A",
    description: "Asset Tokenization Plan",
    done: false,
  },
  {
    id: 5,
    title: "Final Signature",
    description: "Full Legal Acknowledgement",
    done: false,
  },
];

const totalPages = 12;

function unwrapData<T>(response: ApiEnvelope<T> | T): T | undefined {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    const envelope = response as ApiEnvelope<T>;
    return envelope.data;
  }

  return response as T;
}

function normalizeNotifications(
  response: ApiEnvelope<Notification | Notification[]> | Notification | Notification[],
): Notification[] {
  const data = unwrapData(response);

  if (Array.isArray(data)) {
    return data;
  }

  if (data) {
    return [data];
  }

  return [];
}

function normalizeDocuments(
  response:
    | ApiEnvelope<DocumentRecord[] | { data?: DocumentRecord[] }>
    | DocumentRecord[]
    | { data?: DocumentRecord[] },
): DocumentRecord[] {
  const first = unwrapData(response);

  if (Array.isArray(first)) {
    return first;
  }

  if (
    first &&
    typeof first === "object" &&
    "data" in first &&
    Array.isArray(first.data)
  ) {
    return first.data;
  }

  return [];
}

function formatMoney(
  amount: string | number | undefined,
  currency = "USD",
) {
  if (amount === undefined || amount === null || amount === "") {
    return "Amount unavailable";
  }

  const numericAmount = Number(amount);

  if (!Number.isNaN(numericAmount)) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(numericAmount);
    } catch {
      return `${currency} ${numericAmount.toLocaleString()}`;
    }
  }

  return `${currency} ${String(amount)}`;
}

function formatDate(value?: string) {
  if (!value) {
    return "Date unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function titleCase(value?: string) {
  if (!value) {
    return "";
  }

  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function DigitalSigningFlow() {
  const [searchParams] = useSearchParams();

  const documentId =
    searchParams.get("documentId") ||
    searchParams.get("document_id") ||
    "";

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id") ||
    "";

  const transactionId =
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    "";

  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [property, setProperty] = useState<PropertyRecord | null>(null);
  const [transaction, setTransaction] =
    useState<TransactionRecord | null>(null);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");

  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [checklist, setChecklist] = useState(initialChecklist);
  const [showSignModal, setShowSignModal] = useState(false);
  const [signed, setSigned] = useState(false);
  const [signatureNotice, setSignatureNotice] = useState("");

  const loadPageData = useCallback(async () => {
    setLoading(true);

    const [
      userResult,
      notificationResult,
      documentsResult,
      verificationResult,
    ] = await Promise.allSettled([
      api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
      api<
        ApiEnvelope<Notification | Notification[]>
      >("/user/my-notifications"),
      api<
        ApiEnvelope<DocumentRecord[] | { data?: DocumentRecord[] }>
      >("/document-vault/my-documents"),
      api<ApiEnvelope<VerificationStatus>>(
        "/verification/my-status",
      ),
    ]);

    if (userResult.status === "fulfilled") {
      const data = unwrapData(userResult.value);

      if (data) {
        setUser(data);
      }
    }

    if (notificationResult.status === "fulfilled") {
      setNotifications(
        normalizeNotifications(notificationResult.value),
      );
    }

    if (documentsResult.status === "fulfilled") {
      setDocuments(
        normalizeDocuments(documentsResult.value),
      );
    }

    if (verificationResult.status === "fulfilled") {
      const data = unwrapData(verificationResult.value);

      if (data) {
        setVerification(data);
      }
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  useEffect(() => {
    let cancelled = false;

    const loadSpecificData = async () => {
      setDocumentLoading(true);
      setDocumentError("");

      const selectedDocumentId =
        documentId ||
        documents.find((item) => item.id)?.id ||
        "";

      const selectedPropertyId =
        propertyId ||
        documents.find((item) => item.property_id)?.property_id ||
        "";

      const requests: Promise<void>[] = [];

      if (selectedDocumentId) {
        requests.push(
          api<ApiEnvelope<DocumentRecord>>(
            `/document-vault/${encodeURIComponent(selectedDocumentId)}`,
          )
            .then((response) => {
              if (!cancelled) {
                const data = unwrapData(response);

                if (data) {
                  setDocument(data);
                }
              }
            })
            .catch(() => {
              if (!cancelled) {
                setDocumentError(
                  "Unable to load the selected document.",
                );
              }
            }),
        );
      } else if (documents.length > 0) {
        const fallbackDocument = documents[0];

        setDocument(fallbackDocument);
      }

      if (selectedPropertyId) {
        requests.push(
          api<ApiEnvelope<PropertyRecord>>(
            `/property/${encodeURIComponent(selectedPropertyId)}`,
          )
            .then((response) => {
              if (!cancelled) {
                const data = unwrapData(response);

                if (data) {
                  setProperty(data);
                }
              }
            })
            .catch(() => undefined),
        );

        requests.push(
          api<
            ApiEnvelope<{
              property_id?: string;
              property_title?: string;
              data?: DocumentRecord[];
              total?: number;
            }>
          >(
            `/document-vault/property/${encodeURIComponent(selectedPropertyId)}`,
          )
            .then((response) => {
              if (!cancelled) {
                const data = unwrapData(response);

                if (data?.data?.length) {
                  setDocuments(data.data);

                  if (!documentId && !document) {
                    setDocument(data.data[0]);
                  }
                }
              }
            })
            .catch(() => undefined),
        );
      }

      if (transactionId) {
        requests.push(
          api<TransactionRecord>(
            `/transaction/${encodeURIComponent(transactionId)}`,
          )
            .then((response) => {
              if (!cancelled) {
                const data = unwrapData(response);

                if (data) {
                  setTransaction(data);
                }
              }
            })
            .catch(() => undefined),
        );
      }

      await Promise.allSettled(requests);

      if (!cancelled) {
        setDocumentLoading(false);
      }
    };

    if (
      documentId ||
      propertyId ||
      transactionId ||
      documents.length > 0
    ) {
      void loadSpecificData();
    } else {
      setDocumentLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [
    documentId,
    propertyId,
    transactionId,
    documents,
  ]);

  const selectedDocument = document;

  const propertyTitle =
    property?.property_title ||
    selectedDocument?.property?.property_title ||
    transaction?.property?.property_title ||
    "Digital Property Agreement";

  const propertyLocation = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const fallbackPropertyLocation = [
    selectedDocument?.property?.city,
    selectedDocument?.property?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const displayLocation =
    propertyLocation ||
    fallbackPropertyLocation ||
    "Property location unavailable";

  const documentTitle =
    selectedDocument?.document_name ||
    "Digital Purchase & Sales Agreement";

  const documentIdentifier =
    selectedDocument?.id ||
    transaction?.reference ||
    transaction?.id ||
    "Document ID unavailable";

  const transactionAmount =
    transaction?.amount ??
    property?.price ??
    transaction?.property?.price;

  const transactionCurrency =
    transaction?.currency ||
    property?.currency ||
    "USD";

  const transactionStatus = titleCase(
    transaction?.status,
  );

  const unreadNotifications = notifications.filter(
    (item) => !item.is_read,
  ).length;

  const completedCount = checklist.filter(
    (item) => item.done,
  ).length;

  const signerName = [
    user?.first_name,
    user?.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  const signerInitials =
    `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`
      .toUpperCase() || "DH";

  const verificationReady =
    verification?.is_verified === true ||
    verification?.kyc_status === "approved" ||
    verification?.kyc_status === "verified";

  const verificationLabel = verificationReady
    ? "Verified"
    : titleCase(verification?.kyc_status) || "Verification Pending";

  const primaryImage =
    property?.images?.find((image) => image.is_primary)?.url ||
    property?.images?.[0]?.url ||
    transaction?.property?.images?.find(
      (image) => image.is_primary,
    )?.url ||
    transaction?.property?.images?.[0]?.url;

  const completeItem = (id: number) => {
    setChecklist((items) =>
      items.map((item) =>
        item.id === id
          ? { ...item, done: true }
          : item,
      ),
    );
  };

  const handleConfirmSign = () => {
    if (!verificationReady) {
      setSignatureNotice(
        "Your KYC verification must be completed before signing.",
      );
      return;
    }

    setChecklist((items) =>
      items.map((item) => ({
        ...item,
        done: true,
      })),
    );

    setSigned(true);
    setSignatureNotice(
      "Signature confirmed locally. No digital-signature endpoint is currently documented by the backend.",
    );
    setShowSignModal(false);
  };

  const increaseZoom = () => {
    setZoom((value) => Math.min(value + 10, 140));
  };

  const decreaseZoom = () => {
    setZoom((value) => Math.max(value - 10, 80));
  };

  const handleDownload = () => {
    if (!selectedDocument?.document_url) {
      setDocumentError(
        "No document file is available for download.",
      );
      return;
    }

    window.open(
      selectedDocument.document_url,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const markNotificationRead = async (
    notification: Notification,
  ) => {
    if (!notification.id || notification.is_read) {
      return;
    }

    try {
      await api(
        `/notification/${encodeURIComponent(notification.id)}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((items) =>
        items.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item,
        ),
      );
    } catch {
      // Keep notification state unchanged when the request fails.
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((items) =>
        items.map((item) => ({
          ...item,
          is_read: true,
        })),
      );
    } catch {
      // Keep current state when the request fails.
    }
  };

  const documentStatus = selectedDocument?.is_verified
    ? "Verified"
    : "Pending Verification";

  const checklistProgress = useMemo(() => {
    return Math.round(
      (completedCount / initialChecklist.length) * 100,
    );
  }, [completedCount]);

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 w-full border-b border-[#c2c6d2] bg-[#f7f9fc]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[64px] max-w-[1280px] items-center justify-between gap-4 px-5 py-2 md:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => {
                setMenuOpen((value) => !value);
                setNotificationOpen(false);
              }}
              className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1] md:hidden"
            >
              {menuOpen ? (
                <X size={21} />
              ) : (
                <Menu size={21} />
              )}
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0b4d91] text-sm font-extrabold text-white">
                DH
              </div>

              <span className="truncate text-xl font-bold tracking-tight text-[#00366c]">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="hidden min-w-0 items-center gap-5 md:flex">
            <span className="max-w-[360px] truncate text-sm font-medium text-[#424751]">
              {documentTitle}
            </span>

            <div className="flex items-center gap-2 rounded-full border border-[#00366c]/20 bg-[#00366c]/5 px-3 py-1.5">
              <ShieldCheck
                size={17}
                className="text-[#00366c]"
              />

              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00366c]">
                Secured Document
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={notificationOpen}
              onClick={() => {
                setNotificationOpen((value) => !value);
                setMenuOpen(false);
              }}
              className="relative rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1]"
            >
              <Bell size={20} />

              {unreadNotifications > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-[#261a00]">
                  {unreadNotifications > 9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-12 z-[80] w-[320px] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#e0e2e6] px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-[#00366c]">
                      Notifications
                    </p>

                    <p className="text-[11px] text-[#6b7280]">
                      {unreadNotifications} unread
                    </p>
                  </div>

                  {unreadNotifications > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void markAllNotificationsRead();
                      }}
                      className="text-[11px] font-bold text-[#00366c] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-[360px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <Bell
                        size={24}
                        className="mx-auto mb-2 text-[#9ca3af]"
                      />

                      <p className="text-sm font-semibold text-[#424751]">
                        No notifications
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification, index) => (
                      <button
                        key={
                          notification.id ||
                          `notification-${index}`
                        }
                        type="button"
                        onClick={() => {
                          void markNotificationRead(
                            notification,
                          );
                        }}
                        className={`w-full border-b border-[#eef0f2] px-4 py-3 text-left transition hover:bg-[#f7f9fc] ${
                          notification.is_read
                            ? "bg-white"
                            : "bg-[#00366c]/[0.03]"
                        }`}
                      >
                        <div className="flex gap-3">
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              notification.is_read
                                ? "bg-transparent"
                                : "bg-[#d4a017]"
                            }`}
                          />

                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#191c1e]">
                              {notification.title ||
                                "Notification"}
                            </p>

                            <p className="mt-1 text-[11px] leading-5 text-[#424751]">
                              {notification.message ||
                                "You have a new notification."}
                            </p>

                            {notification.created_at && (
                              <p className="mt-1 text-[10px] text-[#8a9099]">
                                {formatDate(
                                  notification.created_at,
                                )}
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

            {menuOpen && (
              <div className="absolute left-0 top-12 z-[80] w-56 overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-2 shadow-2xl md:hidden">
                <Link
                  to="/dashboard"
                  className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
                  onClick={() => setMenuOpen(false)}
                >
                  Dashboard
                </Link>

                <Link
                  to="/document-vault"
                  className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
                  onClick={() => setMenuOpen(false)}
                >
                  Document Vault
                </Link>

                <Link
                  to="/profile"
                  className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {loading && (
        <div className="border-b border-[#c2c6d2] bg-white px-5 py-2 text-center text-[11px] font-semibold text-[#00366c]">
          Preparing for DomyHeritage
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-5 py-6 md:px-8 lg:flex-row lg:px-12 lg:py-8">
        <section className="min-w-0 flex-1 lg:w-2/3">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold tracking-tight text-[#00366c] md:text-[32px]">
                {propertyTitle}
              </h1>

              <p className="mt-1 text-sm text-[#424751] md:text-base">
                {documentTitle} • Page {page} of{" "}
                {totalPages}
              </p>
            </div>

            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={increaseZoom}
                aria-label="Zoom in"
                className="rounded-lg bg-[#e6e8eb] p-2 text-[#303643] transition hover:bg-[#e0e3e6]"
              >
                <ZoomIn size={18} />
              </button>

              <button
                type="button"
                onClick={decreaseZoom}
                aria-label="Zoom out"
                className="rounded-lg bg-[#e6e8eb] p-2 text-[#303643] transition hover:bg-[#e0e3e6]"
              >
                <ZoomOut size={18} />
              </button>

              <button
                type="button"
                onClick={handleDownload}
                aria-label="Download document"
                disabled={!selectedDocument?.document_url}
                className="rounded-lg bg-[#e6e8eb] p-2 text-[#303643] transition hover:bg-[#e0e3e6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download size={18} />
              </button>
            </div>
          </div>

          {documentError && (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#d4a017]/30 bg-[#ffc641]/10 p-4">
              <Info
                size={18}
                className="mt-0.5 shrink-0 text-[#795900]"
              />

              <p className="text-xs leading-5 text-[#424751]">
                {documentError}
              </p>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-[#c2c6d2] bg-white shadow-[0_10px_30px_rgba(0,54,108,0.08)]">
            <div className="h-[520px] overflow-y-auto bg-[#fafafa] p-5 md:h-[680px] md:p-8 lg:h-[800px]">
              {documentLoading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center">
                    <FileText
                      size={32}
                      className="mx-auto mb-3 animate-pulse text-[#00366c]"
                    />

                    <p className="text-sm font-semibold text-[#424751]">
                      Loading document...
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  className="mx-auto max-w-2xl space-y-6 text-sm leading-relaxed text-slate-800 transition-transform"
                  style={{
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: "top center",
                    width: `${100 / (zoom / 100)}%`,
                  }}
                >
                  <div className="mb-8 flex items-start justify-between border-b border-slate-200 pb-6">
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg bg-[#0b4d91] text-2xl font-bold text-white">
                      {primaryImage ? (
                        <img
                          src={primaryImage}
                          alt={propertyTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        "DH"
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-bold text-[#00366c]">
                        {titleCase(
                          selectedDocument?.document_type,
                        ) || "SALES AGREEMENT"}
                      </p>

                      <p className="text-xs uppercase tracking-widest text-slate-500">
                        Document ID: {documentIdentifier}
                      </p>
                    </div>
                  </div>

                  <DocumentSection title="1. Parties Involved">
                    This digital document is associated with the
                    authenticated DomyHeritage account
                    {signerName
                      ? ` belonging to ${signerName}`
                      : ""}
                    . The signer must review the agreement and
                    complete the required verification before
                    confirming the signature.
                  </DocumentSection>

                  <DocumentSection title="2. Property Description">
                    The agreement relates to{" "}
                    <strong>{propertyTitle}</strong>
                    {displayLocation !==
                      "Property location unavailable" && (
                      <>
                        {" "}
                        located at{" "}
                        <strong>{displayLocation}</strong>
                      </>
                    )}
                    . Property information displayed here is
                    loaded from the DomyHeritage property record.
                  </DocumentSection>

                  <DocumentSection title="3. Purchase Price">
                    The recorded transaction amount is{" "}
                    <strong>
                      {formatMoney(
                        transactionAmount,
                        transactionCurrency,
                      )}
                    </strong>
                    .
                    {transactionStatus && (
                      <>
                        {" "}
                        The current transaction status is{" "}
                        <strong>{transactionStatus}</strong>.
                      </>
                    )}
                  </DocumentSection>

                  <div className="relative rounded-xl border-2 border-[#795900]/20 bg-[#ffc641]/10 p-5 md:p-6">
                    <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-[#795900]">
                      <Info size={15} />
                      Verification &amp; Agreement Review
                    </p>

                    <p className="italic text-[#424751]">
                      Review the agreement, verify the transaction
                      details, and complete the required checklist
                      before confirming your signature.
                    </p>

                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => completeItem(3)}
                        className="flex items-center gap-2 rounded-lg bg-[#00366c] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-95"
                      >
                        <PenLine size={14} />

                        {checklist[2].done
                          ? "Initialed"
                          : "Initial Required"}
                      </button>
                    </div>
                  </div>

                  <DocumentSection title="4. Verification Status">
                    Your current verification status is{" "}
                    <strong>{verificationLabel}</strong>.
                    {verification?.bvn_verified && (
                      <>
                        {" "}
                        BVN verification is complete.
                      </>
                    )}
                    {verification?.nin_verified && (
                      <>
                        {" "}
                        NIN verification is complete.
                      </>
                    )}
                  </DocumentSection>

                  <div className="flex min-h-48 items-center justify-center rounded-xl border-2 border-dashed border-slate-200 text-sm text-slate-400">
                    End of Page {page} Content View
                  </div>
                </div>
              )}
            </div>

            <div className="flex h-14 items-center justify-center gap-5 border-t border-[#c2c6d2] bg-[#f2f4f7] text-sm font-semibold text-[#424751]">
              <button
                type="button"
                disabled={page === 1}
                onClick={() =>
                  setPage((value) =>
                    Math.max(value - 1, 1),
                  )
                }
                className="rounded-full p-2 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>

              <span>
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page === totalPages}
                onClick={() =>
                  setPage((value) =>
                    Math.min(value + 1, totalPages),
                  )
                }
                className="rounded-full p-2 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-5 lg:w-[380px] xl:w-[410px]">
          <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm md:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#00366c]">
                  Signing Checklist
                </h2>

                <p className="mt-1 text-[11px] text-[#6b7280]">
                  {checklistProgress}% complete
                </p>
              </div>

              <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#00366c]">
                {completedCount}/5 Done
              </span>
            </div>

            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#e6e8eb]">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all"
                style={{
                  width: `${checklistProgress}%`,
                }}
              />
            </div>

            <div className="space-y-2">
              {checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    !item.done && completeItem(item.id)
                  }
                  className={`group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    item.done
                      ? "border-transparent bg-[#f2f4f7]"
                      : "border-[#c2c6d2] bg-white hover:-translate-y-0.5 hover:border-[#00366c] hover:shadow-md"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      item.done
                        ? "bg-emerald-500 text-white"
                        : "border-2 border-[#c2c6d2] text-transparent group-hover:border-[#00366c]"
                    }`}
                  >
                    {item.done && (
                      <Check
                        size={14}
                        strokeWidth={3}
                      />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#191c1e]">
                      {item.title}
                    </span>

                    <span className="mt-0.5 block text-[11px] text-[#424751]">
                      {item.description}
                    </span>
                  </span>

                  {!item.done && (
                    <ArrowRight
                      size={16}
                      className="shrink-0 text-[#00366c] opacity-0 transition group-hover:opacity-100"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm md:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00366c]">
                  Document Information
                </p>

                <h3 className="mt-1 text-lg font-semibold text-[#00366c]">
                  {documentTitle}
                </h3>
              </div>

              <FileText
                size={22}
                className="text-[#00366c]"
              />
            </div>

            <div className="space-y-3 text-xs">
              <InfoRow
                label="Document ID"
                value={documentIdentifier}
              />

              <InfoRow
                label="Document status"
                value={documentStatus}
              />

              <InfoRow
                label="Property"
                value={propertyTitle}
              />

              <InfoRow
                label="Location"
                value={displayLocation}
              />

              <InfoRow
                label="Transaction"
                value={
                  transaction?.reference ||
                  transaction?.id ||
                  "Not linked"
                }
              />

              <InfoRow
                label="Amount"
                value={formatMoney(
                  transactionAmount,
                  transactionCurrency,
                )}
              />

              <InfoRow
                label="KYC"
                value={verificationLabel}
              />
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!selectedDocument?.document_url}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={15} />
                Open Document
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[20px] bg-[#00366c] p-5 text-white shadow-xl md:p-6">
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />

            <div className="relative">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a7c8ff]">
                Authorization Required
              </p>

              <h3 className="text-xl font-semibold">
                Digital Signature
              </h3>

              <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 p-3">
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={signerName || "Signer"}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                    {signerInitials}
                  </div>
                )}

                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">
                    {signerName || "Authenticated Signer"}
                  </p>

                  <p className="truncate text-[10px] text-white/60">
                    {user?.email || "Authenticated account"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSignatureNotice("");

                  if (!verificationReady) {
                    setSignatureNotice(
                      "KYC verification is required before signing.",
                    );
                  }

                  setShowSignModal(true);
                }}
                className="group mt-5 flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 p-5 transition hover:bg-white/15 active:scale-[0.99]"
              >
                <div className="mb-3 w-full border-b-2 border-dashed border-white/50" />

                <PenLine
                  size={32}
                  className="text-[#ffdfa0] transition group-hover:scale-110"
                />

                <span className="text-sm font-bold">
                  {signed
                    ? "Signature Confirmed"
                    : "Tap to Sign"}
                </span>

                <span className="text-center text-[10px] text-white/60">
                  Verification status is checked before confirmation
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSignatureNotice("");

                  if (!verificationReady) {
                    setSignatureNotice(
                      "KYC verification is required before signing.",
                    );
                  }

                  setShowSignModal(true);
                }}
                disabled={signed}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#d4a017] to-[#795900] px-4 py-3 font-bold text-[#261a00] shadow-lg transition hover:shadow-[#795900]/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {signed
                  ? "Signed & Verified"
                  : "Confirm & Sign"}

                <Verified size={18} />
              </button>

              {signatureNotice && (
                <p className="mt-3 rounded-lg bg-white/10 p-3 text-[10px] leading-5 text-white/80">
                  {signatureNotice}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[#c2c6d2] bg-[#eceef1] p-4">
            <LockKeyhole
              size={20}
              className="mt-0.5 shrink-0 text-[#00366c]"
            />

            <p className="text-[11px] leading-relaxed text-[#424751]">
              Your document is protected by the DomyHeritage
              document-vault security layer. Actual digital-signature
              persistence requires a backend signing endpoint.
            </p>
          </div>
        </aside>
      </main>

      <footer className="mt-auto border-t border-[#c2c6d2] px-5 py-4 text-xs text-[#424751] md:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-[#00366c]">
              © 2026 DomyHeritage
            </span>

            <span className="hidden sm:inline">•</span>

            <span className="hidden sm:inline">
              Digital Signing
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/privacy"
              className="transition hover:text-[#00366c]"
            >
              Privacy Policy
            </Link>

            <Link
              to="/resources"
              className="transition hover:text-[#00366c]"
            >
              Digital Deed Disclosure
            </Link>
          </div>
        </div>
      </footer>

      {showSignModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="signature-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-[#00366c]">
                <ShieldCheck size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <h3
                    id="signature-dialog-title"
                    className="text-lg font-bold text-[#00366c]"
                  >
                    Confirm digital signature
                  </h3>

                  <button
                    type="button"
                    aria-label="Close signature dialog"
                    onClick={() =>
                      setShowSignModal(false)
                    }
                    className="rounded-full p-1.5 text-[#424751] transition hover:bg-[#f2f4f7]"
                  >
                    <X size={18} />
                  </button>
                </div>

                <p className="mt-1 text-sm leading-6 text-[#424751]">
                  Review the document information and confirm
                  that you authorize this signature action.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
              <InfoRow
                label="Document"
                value={documentIdentifier}
              />

              <div className="mt-3">
                <InfoRow
                  label="Property"
                  value={propertyTitle}
                />
              </div>

              <div className="mt-3">
                <InfoRow
                  label="Purchase price"
                  value={formatMoney(
                    transactionAmount,
                    transactionCurrency,
                  )}
                />
              </div>

              <div className="mt-3">
                <InfoRow
                  label="Verification"
                  value={verificationLabel}
                />
              </div>

              {transaction?.escrow?.status && (
                <div className="mt-3">
                  <InfoRow
                    label="Escrow"
                    value={titleCase(
                      transaction.escrow.status,
                    )}
                  />
                </div>
              )}
            </div>

            {!verificationReady && (
              <div className="mt-4 rounded-xl border border-[#d4a017]/30 bg-[#ffc641]/10 p-3">
                <p className="text-xs leading-5 text-[#795900]">
                  Your current KYC status is{" "}
                  <strong>
                    {verificationLabel}
                  </strong>
                  . Complete verification before confirming
                  the signature.
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() =>
                  setShowSignModal(false)
                }
                className="rounded-xl border border-[#c2c6d2] px-5 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmSign}
                disabled={!verificationReady || signed}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {signed
                  ? "Signed"
                  : "Confirm & Sign"}

                <Verified size={17} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DocumentSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-3 border-l-4 border-[#00366c] pl-3 text-sm font-bold uppercase text-[#303643]">
        {title}
      </h3>

      <p>{children}</p>
    </section>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-[#6b7280]">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-semibold text-[#191c1e]">
        {value}
      </span>
    </div>
  );
}
