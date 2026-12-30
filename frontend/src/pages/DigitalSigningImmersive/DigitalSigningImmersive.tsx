import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Info,
  Lock,
  Menu,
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
  completed: boolean;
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

type NotificationItem = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type PropertyData = {
  id?: string;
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
  parking_spaces?: number;
  property_description?: string;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
};

type DocumentData = {
  id?: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: PropertyData;
  user?: UserProfile;
};

type TransactionData = {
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
  property?: PropertyData & {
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
  user?: UserProfile;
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

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

const initialChecklist: ChecklistItem[] = [
  {
    id: 1,
    title: "Party Verification",
    description: "Confirmed via account verification",
    completed: false,
  },
  {
    id: 2,
    title: "Price Acceptance",
    description: "Transaction price confirmed",
    completed: false,
  },
  {
    id: 3,
    title: "Initial Clause 4.2",
    description: "Possession & Delivery",
    completed: false,
  },
  {
    id: 4,
    title: "Initial Addendum A",
    description: "Asset Tokenization Plan",
    completed: false,
  },
  {
    id: 5,
    title: "Final Signature",
    description: "Legal Acknowledgement",
    completed: false,
  },
];

function GlassIconButton({
  children,
  label,
  onClick,
  disabled = false,
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/50 bg-white/65 text-[#00366c] shadow-sm backdrop-blur-md transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function ChecklistRow({
  item,
  onClick,
}: {
  item: ChecklistItem;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={item.completed || !onClick}
      className={[
        "group flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all",
        item.completed
          ? "border-white/30 bg-white/60"
          : "cursor-pointer border-white/30 bg-white/35 hover:bg-white/65",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all",
          item.completed
            ? "border-transparent bg-emerald-500 text-white shadow-sm"
            : "border-[#00366c]/25 text-transparent group-hover:border-[#00366c]/60",
        ].join(" ")}
      >
        {item.completed && <Check className="h-4 w-4 stroke-[3]" />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-[#00366c]">
          {item.title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-4 text-[#00366c]/60">
          {item.description}
        </span>
      </span>

      {!item.completed && onClick && (
        <ChevronRight className="h-4 w-4 shrink-0 text-[#00366c] opacity-0 transition-opacity group-hover:opacity-100" />
      )}
    </button>
  );
}

function DocumentSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-3 border-l-4 border-[#00366c] pl-3 text-sm font-extrabold uppercase tracking-wide text-[#00366c]">
        {number}. {title}
      </h3>
      <div className="text-[13px] leading-7 text-slate-700">{children}</div>
    </section>
  );
}

function getApiData<T>(response: ApiEnvelope<T>): T | undefined {
  return response.data;
}

function formatCurrency(
  amount: string | number | undefined,
  currency = "USD",
) {
  if (amount === undefined || amount === null || amount === "") {
    return "Price unavailable";
  }

  const numericAmount =
    typeof amount === "number"
      ? amount
      : Number(String(amount).replace(/,/g, ""));

  if (!Number.isFinite(numericAmount)) {
    return `${amount} ${currency}`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${numericAmount.toLocaleString()} ${currency}`;
  }
}

function formatStatus(value?: string) {
  if (!value) return "Unknown";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDate(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(date);
}

export default function DigitalSigningImmersive() {
  const { id: routeDocumentId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  const queryDocumentId =
    searchParams.get("documentId") ||
    searchParams.get("document_id") ||
    undefined;

  const queryPropertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id") ||
    undefined;

  const transactionId =
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    undefined;

  const requestedDocumentId = routeDocumentId || queryDocumentId;

  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [checklist, setChecklist] =
    useState<ChecklistItem[]>(initialChecklist);
  const [signatureState, setSignatureState] = useState<
    "idle" | "drawing" | "verified"
  >("idle");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<
    NotificationItem[]
  >([]);
  const [signingDocument, setSigningDocument] =
    useState<DocumentData | null>(null);
  const [property, setProperty] = useState<PropertyData | null>(
    null,
  );
  const [transaction, setTransaction] =
    useState<TransactionData | null>(null);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [error, setError] = useState("");

  const completedCount = useMemo(
    () => checklist.filter((item) => item.completed).length,
    [checklist],
  );

  const clauseCompleted = checklist[2]?.completed ?? false;

  const documentTitle =
    signingDocument?.document_name ||
    "Sales Agreement - Unit 402";

  const propertyTitle =
    property?.property_title ||
    signingDocument?.property?.property_title ||
    transaction?.property?.property_title ||
    "Property Agreement";

  const propertyAddress =
    [
      property?.address || transaction?.property?.address,
      property?.city || transaction?.property?.city,
      property?.state || transaction?.property?.state,
      property?.country || transaction?.property?.country,
    ]
      .filter(Boolean)
      .join(", ") || "Property address unavailable";

  const transactionAmount = transaction?.amount;

  const transactionCurrency =
    transaction?.currency ||
    property?.currency ||
    transaction?.property?.currency ||
    "USD";

  const displayPrice =
    transactionAmount !== undefined
      ? formatCurrency(transactionAmount, transactionCurrency)
      : property?.price
        ? formatCurrency(property.price, property.currency || "USD")
        : "Price unavailable";

  const signerName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    "Verified account holder";

  const documentId =
    signingDocument?.id || requestedDocumentId || "Unavailable";

  const kycVerified =
    verification?.is_verified === true ||
    verification?.kyc_status === "verified";

  const partyVerified =
    user?.is_verified === true || kycVerified;

  useEffect(() => {
    let cancelled = false;

    const loadSigningData = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          userResult,
          notificationResult,
          verificationResult,
          documentsResult,
        ] = await Promise.allSettled([
          api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
          api<ApiEnvelope<NotificationItem[]>>(
            "/user/my-notifications",
          ),
          api<ApiEnvelope<VerificationStatus>>(
            "/verification/my-status",
          ),
          api<
            ApiEnvelope<{
              data?: DocumentData[];
              total?: number;
            }>
          >("/document-vault/my-documents"),
        ]);

        if (cancelled) return;

        if (userResult.status === "fulfilled") {
          const userData = getApiData(userResult.value);

          if (userData) {
            setUser(userData);
          }
        }

        if (notificationResult.status === "fulfilled") {
          const notificationData =
            getApiData(notificationResult.value);

          if (Array.isArray(notificationData)) {
            setNotifications(notificationData);
          }
        }

        if (verificationResult.status === "fulfilled") {
          const verificationData =
            getApiData(verificationResult.value);

          if (verificationData) {
            setVerification(verificationData);
          }
        }

        let resolvedDocument: DocumentData | null = null;

        if (requestedDocumentId) {
          setDocumentLoading(true);

          try {
            const response = await api<
              ApiEnvelope<DocumentData>
            >(
              `/document-vault/${encodeURIComponent(
                requestedDocumentId,
              )}`,
            );

            const documentData = getApiData(response);

            if (documentData && !cancelled) {
              resolvedDocument = documentData;
              setSigningDocument(documentData);
            }
          } catch {
            if (!cancelled) {
              setSigningDocument(null);
            }
          } finally {
            if (!cancelled) {
              setDocumentLoading(false);
            }
          }
        }

        if (
          !resolvedDocument &&
          documentsResult.status === "fulfilled"
        ) {
          const documentsData =
            getApiData(documentsResult.value);

          const availableDocuments =
            documentsData?.data ?? [];

          const firstDocument = availableDocuments[0];

          if (firstDocument && !cancelled) {
            resolvedDocument = firstDocument;
            setSigningDocument(firstDocument);
          }
        }

        const resolvedPropertyId =
          queryPropertyId ||
          resolvedDocument?.property_id ||
          resolvedDocument?.property?.id;

        if (resolvedPropertyId) {
          try {
            const propertyResult = await api<
              ApiEnvelope<PropertyData>
            >(
              `/property/${encodeURIComponent(
                resolvedPropertyId,
              )}`,
            );

            const propertyData = getApiData(propertyResult);

            if (propertyData && !cancelled) {
              setProperty(propertyData);
            }
          } catch {
            if (!cancelled && resolvedDocument?.property) {
              setProperty(resolvedDocument.property);
            }
          }

          try {
            await api<
              ApiEnvelope<{
                property_id?: string;
                property_title?: string;
                data?: DocumentData[];
                total?: number;
              }>
            >(
              `/document-vault/property/${encodeURIComponent(
                resolvedPropertyId,
              )}`,
            );
          } catch {
            // Supplementary property-document request.
          }
        } else if (
          !cancelled &&
          resolvedDocument?.property
        ) {
          setProperty(resolvedDocument.property);
        }

        if (transactionId) {
          try {
            const transactionResult = await api<
              ApiEnvelope<TransactionData>
            >(
              `/transaction/${encodeURIComponent(
                transactionId,
              )}`,
            );

            const transactionData =
              getApiData(transactionResult);

            if (transactionData && !cancelled) {
              setTransaction(transactionData);
            }
          } catch {
            if (!cancelled) {
              setTransaction(null);
            }
          }
        }

        if (
          !cancelled &&
          userResult.status === "rejected" &&
          verificationResult.status === "rejected" &&
          documentsResult.status === "rejected"
        ) {
          setError(
            "Unable to load your signing information. Please check your connection and try again.",
          );
        }
      } catch {
        if (!cancelled) {
          setError(
            "Unable to load the signing session. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadSigningData();

    return () => {
      cancelled = true;
    };
  }, [
    requestedDocumentId,
    queryPropertyId,
    transactionId,
  ]);

  useEffect(() => {
    setChecklist((current) =>
      current.map((item) => {
        if (item.id === 1) {
          return {
            ...item,
            completed: partyVerified,
            description: partyVerified
              ? `Verified account • ${signerName}`
              : "Complete account/KYC verification",
          };
        }

        if (item.id === 2) {
          return {
            ...item,
            completed: Boolean(
              transaction?.amount || property?.price,
            ),
            description:
              transaction?.amount || property?.price
                ? `Confirmed at ${displayPrice}`
                : "Transaction price unavailable",
          };
        }

        return item;
      }),
    );
  }, [
    partyVerified,
    signerName,
    transaction?.amount,
    property?.price,
    displayPrice,
  ]);

  useEffect(() => {
    if (signatureState !== "drawing") return;

    const timer = window.setTimeout(() => {
      setSignatureState("verified");

      setChecklist((current) =>
        current.map((item) =>
          item.id === 5
            ? {
                ...item,
                completed: true,
                description:
                  "Local signing confirmation complete",
              }
            : item,
        ),
      );
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [signatureState]);

  const completeClause = () => {
    setChecklist((current) =>
      current.map((item) =>
        item.id === 3
          ? { ...item, completed: true }
          : item,
      ),
    );
  };

  const completeAddendum = () => {
    setChecklist((current) =>
      current.map((item) =>
        item.id === 4
          ? { ...item, completed: true }
          : item,
      ),
    );
  };

  const handleNotificationRead = async (
    notificationId: string,
  ) => {
    try {
      await api(
        `/notification/${encodeURIComponent(
          notificationId,
        )}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (requestError) {
      console.error(
        "Unable to mark notification as read:",
        requestError,
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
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

  const handleDownload = () => {
    if (signingDocument?.document_url) {
      window.open(
        signingDocument.document_url,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }

    const content = [
      "DOMYHERITAGE",
      documentTitle.toUpperCase(),
      "",
      `Document ID: ${documentId}`,
      `Property: ${propertyTitle}`,
      `Address: ${propertyAddress}`,
      `Purchase Price: ${displayPrice}`,
      `Signer: ${signerName}`,
      transaction?.reference
        ? `Transaction Reference: ${transaction.reference}`
        : "",
      transaction?.status
        ? `Transaction Status: ${formatStatus(
            transaction.status,
          )}`
        : "",
      "",
      "This is a digital signing session preview.",
      "No backend digital-signature endpoint is currently available.",
    ]
      .filter(Boolean)
      .join("\n");

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = globalThis.document.createElement("a");

    anchor.href = url;
    anchor.download =
      "DomyHeritage-Digital-Signing-Session.txt";

    globalThis.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const handleConfirmSign = () => {
    window.alert(
      "The signing steps have been completed locally. The current backend does not expose a digital-signature submission endpoint, so no signature was persisted to the server.",
    );
  };

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const signatureReady =
    signatureState === "verified" && completedCount >= 5;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f7f9fc] font-sans text-[#191c1e]">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#00366c]/10 blur-3xl" />
        <div className="absolute -right-40 bottom-10 h-[32rem] w-[32rem] rounded-full bg-[#d4a017]/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(0,54,108,0.08),transparent_42%)]" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(0,54,108,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(0,54,108,0.8) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      <header className="sticky top-0 z-50 flex min-h-[64px] items-center justify-between border-b border-[#c2c6d2]/50 bg-white/75 px-4 py-2 shadow-sm backdrop-blur-xl sm:px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#00366c]/5"
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-sm font-black text-white shadow-md">
              DH
            </div>

            <span className="hidden text-lg font-extrabold tracking-tight text-[#00366c] sm:inline">
              DomyHeritage
            </span>
          </div>
        </div>

        <div className="hidden items-center gap-5 md:flex">
          <div className="text-sm font-semibold text-[#00366c]/70">
            Document: {documentTitle}
          </div>

          <div className="relative flex items-center gap-2 overflow-hidden rounded-full border border-[#00366c]/10 bg-[#00366c]/5 px-3 py-1.5">
            <span className="absolute inset-y-0 -left-full w-1/2 animate-[scan_3s_linear_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent" />

            <ShieldCheck className="relative h-4 w-4 text-[#00366c]" />

            <span className="relative text-[10px] font-extrabold uppercase tracking-widest text-[#00366c]">
              Blockchain Secured
            </span>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() =>
              setNotificationOpen((value) => !value)
            }
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#00366c]/5"
          >
            <Bell className="h-5 w-5" />

            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[8px] font-black text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notificationOpen && (
            <div className="absolute right-0 top-12 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/70 bg-white/95 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-[#00366c]">
                    Notifications
                  </p>

                  <p className="text-[10px] text-slate-400">
                    {unreadCount} unread
                  </p>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllNotificationsRead}
                    className="text-[10px] font-bold text-[#00366c] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-auto">
                {notifications.length === 0 ? (
                  <div className="p-5">
                    <p className="text-sm font-bold text-[#00366c]">
                      Signing session active
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      No notifications are currently available.
                    </p>
                  </div>
                ) : (
                  notifications.slice(0, 10).map(
                    (notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() =>
                          !notification.is_read &&
                          handleNotificationRead(
                            notification.id,
                          )
                        }
                        className={[
                          "block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50",
                          !notification.is_read
                            ? "bg-[#00366c]/[0.035]"
                            : "bg-white",
                        ].join(" ")}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-bold text-[#00366c]">
                            {notification.title ||
                              "Notification"}
                          </p>

                          {!notification.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#d4a017]" />
                          )}
                        </div>

                        <p className="mt-1 text-[11px] leading-5 text-slate-500">
                          {notification.message ||
                            "Notification details unavailable."}
                        </p>

                        {notification.created_at && (
                          <p className="mt-1 text-[9px] text-slate-400">
                            {formatDate(
                              notification.created_at,
                            )}
                          </p>
                        )}
                      </button>
                    ),
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-x-0 top-[64px] z-40 border-b border-white/50 bg-white/95 p-4 shadow-xl backdrop-blur-xl md:hidden">
          <div className="mx-auto max-w-7xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#00366c]/50">
              Current document
            </p>

            <p className="mt-1 text-sm font-bold text-[#00366c]">
              {documentTitle}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Signer: {signerName}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="relative z-20 mx-auto mt-4 max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        </div>
      )}

      <main className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8 lg:py-8">
        <section className="min-w-0 flex-1 lg:w-2/3">
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="rounded-2xl border border-white/60 bg-white/45 p-3 shadow-sm backdrop-blur-md">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4a017]">
                Digital signing session
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                {propertyTitle}
              </h1>

              <p className="mt-1 text-sm text-[#00366c]/70">
                {documentTitle} • Page {page} of 12
              </p>

              {propertyAddress !==
                "Property address unavailable" && (
                <p className="mt-1 text-xs text-slate-500">
                  {propertyAddress}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <GlassIconButton
                label="Zoom in"
                onClick={() =>
                  setZoom((value) =>
                    Math.min(value + 10, 130),
                  )
                }
              >
                <ZoomIn className="h-4 w-4" />
              </GlassIconButton>

              <GlassIconButton
                label="Zoom out"
                onClick={() =>
                  setZoom((value) =>
                    Math.max(value - 10, 80),
                  )
                }
              >
                <ZoomOut className="h-4 w-4" />
              </GlassIconButton>

              <GlassIconButton
                label="Download document"
                onClick={handleDownload}
              >
                <Download className="h-4 w-4" />
              </GlassIconButton>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl shadow-[#00366c]/10">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#00366c]" />

                <span className="text-xs font-bold text-[#00366c]">
                  Document ID:{" "}
                  {documentId === "Unavailable"
                    ? "Unavailable"
                    : `#${documentId}`}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {signingDocument?.is_verified && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}

                <span className="text-xs font-semibold text-slate-400">
                  Zoom {zoom}%
                </span>
              </div>
            </div>

            {documentLoading || loading ? (
              <div className="flex h-[620px] items-center justify-center bg-[#eef1f5] sm:h-[720px] lg:h-[780px]">
                <div className="text-center">
                  <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#00366c]/10 border-t-[#00366c]" />

                  <p className="mt-4 text-sm font-bold text-[#00366c]">
                    Preparing for DomyHeritage
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Loading your signing session...
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-[620px] overflow-auto bg-[#eef1f5] p-4 sm:h-[720px] sm:p-8 lg:h-[780px]">
                <article
                  className="mx-auto min-h-[1000px] max-w-[760px] origin-top rounded-sm bg-[#fffefb] p-6 shadow-[0_15px_45px_rgba(0,54,108,0.12)] transition-transform duration-200 sm:p-10 md:p-14"
                  style={{
                    transform: `scale(${zoom / 100})`,
                  }}
                >
                  <div className="flex items-start justify-between border-b border-slate-200 pb-6">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#00366c] text-xl font-black text-white">
                      DH
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-extrabold tracking-wide text-[#00366c]">
                        SALES AGREEMENT
                      </p>

                      <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                        Document ID: {documentId}
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 space-y-7">
                    <DocumentSection
                      number="1"
                      title="Parties Involved"
                    >
                      <p>
                        This Purchase and Sales Agreement is
                        entered into between the Seller and the
                        undersigned Buyer. The current signing
                        account is{" "}
                        <strong className="text-slate-900">
                          {signerName}
                        </strong>
                        {user?.email && (
                          <> ({user.email})</>
                        )}
                        .
                      </p>
                    </DocumentSection>

                    <DocumentSection
                      number="2"
                      title="Property Description"
                    >
                      <p>
                        The Seller agrees to sell and the Buyer
                        agrees to purchase the real property
                        commonly known as{" "}
                        <strong className="text-slate-900">
                          {propertyTitle}
                        </strong>
                        , located at{" "}
                        <strong className="text-slate-900">
                          {propertyAddress}
                        </strong>
                        .
                      </p>

                      {property?.property_description && (
                        <p className="mt-3">
                          {property.property_description}
                        </p>
                      )}
                    </DocumentSection>

                    <DocumentSection
                      number="3"
                      title="Purchase Price"
                    >
                      <p>
                        The current transaction value is{" "}
                        <strong className="text-slate-900">
                          {displayPrice}
                        </strong>
                        .
                      </p>

                      {transaction?.reference && (
                        <p className="mt-2 text-xs text-slate-500">
                          Transaction reference:{" "}
                          <strong>
                            {transaction.reference}
                          </strong>
                        </p>
                      )}

                      {transaction?.status && (
                        <p className="mt-1 text-xs text-slate-500">
                          Transaction status:{" "}
                          <strong>
                            {formatStatus(
                              transaction.status,
                            )}
                          </strong>
                        </p>
                      )}
                    </DocumentSection>

                    <div
                      className={[
                        "relative rounded-2xl border-2 p-5 transition-all sm:p-6",
                        clauseCompleted
                          ? "border-emerald-300 bg-emerald-50/70"
                          : "border-[#d4a017]/30 bg-[#d4a017]/10",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#795900]">
                        <Info className="h-4 w-4" />
                        Critical Clause 4.2: Delivery of
                        Possession
                      </div>

                      <p className="mt-3 text-sm italic leading-7 text-slate-700">
                        The Seller shall deliver possession of
                        the Property on the Closing Date.
                        Possession shall be deemed delivered when
                        the Buyer receives the applicable digital
                        keys and title-transfer confirmation.
                      </p>

                      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-[11px] font-semibold text-slate-400">
                          {clauseCompleted
                            ? "Clause successfully initialed"
                            : "Your initial is required"}
                        </span>

                        <button
                          type="button"
                          onClick={completeClause}
                          disabled={clauseCompleted}
                          className={[
                            "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-md transition active:scale-95 disabled:cursor-default",
                            clauseCompleted
                              ? "bg-emerald-600"
                              : "bg-[#00366c] hover:bg-[#0b4d91]",
                          ].join(" ")}
                        >
                          {clauseCompleted ? (
                            <>
                              <Verified className="h-4 w-4" />
                              Initialed
                            </>
                          ) : (
                            <>
                              <PenLine className="h-4 w-4" />
                              Initial Required
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <DocumentSection
                      number="4"
                      title="Additional Terms"
                    >
                      <p>
                        Buyer acknowledges that this transaction
                        is facilitated via the Heritage platform.
                        Final settlement remains contingent upon
                        the applicable verification and
                        transaction requirements.
                      </p>

                      {verification && (
                        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs">
                          <p className="font-bold text-[#00366c]">
                            Verification status
                          </p>

                          <div className="mt-2 grid gap-1 text-slate-500">
                            <span>
                              KYC:{" "}
                              {formatStatus(
                                verification.kyc_status,
                              )}
                            </span>

                            <span>
                              BVN:{" "}
                              {verification.bvn_verified
                                ? "Verified"
                                : "Not verified"}
                            </span>

                            <span>
                              NIN:{" "}
                              {verification.nin_verified
                                ? "Verified"
                                : "Not verified"}
                            </span>
                          </div>
                        </div>
                      )}
                    </DocumentSection>

                    <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center text-xs font-medium text-slate-400">
                      End of Page {page} Content View
                    </div>
                  </div>

                  <div className="mt-10 flex items-center justify-between border-t border-slate-200 pt-5 text-[10px] text-slate-400">
                    <span>{propertyTitle}</span>
                    <span>
                      DomyHeritage Digital Registry
                    </span>
                  </div>
                </article>
              </div>
            )}

            <div className="flex h-14 items-center justify-center gap-5 border-t border-slate-200 bg-white text-xs font-semibold text-slate-500">
              <button
                type="button"
                aria-label="Previous page"
                disabled={page === 1}
                onClick={() =>
                  setPage((value) =>
                    Math.max(1, value - 1),
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span>Page {page} of 12</span>

              <button
                type="button"
                aria-label="Next page"
                disabled={page === 12}
                onClick={() =>
                  setPage((value) =>
                    Math.min(12, value + 1),
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <aside className="flex w-full flex-col gap-5 lg:w-[390px] lg:shrink-0">
          <div className="rounded-[24px] border border-white/60 bg-white/70 p-5 shadow-xl backdrop-blur-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d4a017]">
                  Progress
                </p>

                <h2 className="mt-1 text-xl font-bold text-[#00366c]">
                  Signing Checklist
                </h2>
              </div>

              <span className="shrink-0 rounded-full bg-[#00366c]/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[#00366c]">
                {completedCount}/5 Done
              </span>
            </div>

            <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-[#00366c]/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00366c] to-[#d4a017] transition-all duration-500"
                style={{
                  width: `${(completedCount / 5) * 100}%`,
                }}
              />
            </div>

            <div className="space-y-2">
              {checklist.map((item) => (
                <ChecklistRow
                  key={item.id}
                  item={item}
                  onClick={
                    item.id === 4 && !item.completed
                      ? completeAddendum
                      : item.id === 3 && !item.completed
                        ? completeClause
                        : undefined
                  }
                />
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[24px] border border-white/20 bg-[#00366c]/95 p-5 text-white shadow-2xl sm:p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#d4a017]/20 blur-2xl" />

            <div className="pointer-events-none absolute bottom-0 left-0 h-24 w-24 rounded-full bg-white/5 blur-xl" />

            <div className="relative">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a7c8ff]">
                Authorization Required
              </p>

              <h3 className="mt-1 text-2xl font-bold">
                Digital Signature
              </h3>

              <div className="mt-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] leading-5 text-white/60">
                {partyVerified
                  ? `Verified signer: ${signerName}`
                  : "Account verification is still pending."}

                {transaction?.status && (
                  <>
                    {" "}
                    Transaction:{" "}
                    {formatStatus(transaction.status)}.
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={signatureState !== "idle"}
                onClick={() => setSignatureState("drawing")}
                className="group mt-5 flex min-h-[175px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/[0.08] p-5 backdrop-blur-xl transition hover:bg-white/[0.12] active:scale-[0.99] disabled:cursor-default"
              >
                <div className="w-full border-b-2 border-dashed border-white/20" />

                <div className="flex h-16 items-center justify-center">
                  {signatureState === "idle" && (
                    <PenLine className="h-9 w-9 animate-pulse text-[#f6be39] transition group-hover:scale-110" />
                  )}

                  {signatureState === "drawing" && (
                    <svg
                      className="h-14 w-36 text-[#f6be39]"
                      viewBox="0 0 140 55"
                      fill="none"
                    >
                      <path
                        d="M8 41 C22 8, 31 11, 35 35 C39 53, 51 39, 60 27 C71 12, 78 22, 78 34 C78 49, 93 44, 102 29 C112 13, 121 22, 132 8"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="500"
                        strokeDashoffset="500"
                        className="animate-[drawSignature_1.8s_ease_forwards]"
                      />
                    </svg>
                  )}

                  {signatureState === "verified" && (
                    <span className="flex h-14 w-14 animate-[popIn_.4s_ease-out] items-center justify-center rounded-full bg-emerald-500/20">
                      <Check className="h-9 w-9 text-emerald-400" />
                    </span>
                  )}
                </div>

                <p className="text-sm font-bold">
                  {signatureState === "idle"
                    ? "Tap to Sign"
                    : signatureState === "drawing"
                      ? "Verifying Identity..."
                      : "Identity Verified"}
                </p>

                <p className="text-center text-[10px] text-white/50">
                  {signatureState === "verified"
                    ? "Local signing confirmation generated"
                    : "Identity verification will be simulated until a signing API is available"}
                </p>
              </button>

              <button
                type="button"
                disabled={!signatureReady}
                onClick={handleConfirmSign}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#d4a017] to-[#795900] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:grayscale disabled:opacity-50"
              >
                Confirm &amp; Sign
                <Verified className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative flex gap-3 overflow-hidden rounded-2xl border border-white/60 bg-white/55 p-4 shadow-sm backdrop-blur-md">
            <Lock className="relative mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

            <p className="text-[11px] leading-5 text-[#00366c]/70">
              Your document is protected by DomyHeritage
              document-vault access controls. The current backend
              provides document verification and transaction data,
              but does not expose a digital-signature submission
              API.
            </p>
          </div>
        </aside>
      </main>

      <footer className="relative z-10 mt-4 flex flex-col gap-3 border-t border-white/50 bg-white/45 px-4 py-5 text-[11px] text-[#00366c]/60 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-[#00366c]">
            © 2023 DomyHeritage
          </span>

          <span className="hidden sm:inline">•</span>

          <span>
            {transaction?.reference
              ? `Transaction: ${transaction.reference}`
              : "Digital Signing Session"}
          </span>
        </div>

        <div className="flex flex-wrap gap-4">
          <button
            type="button"
            className="transition hover:text-[#00366c]"
            onClick={() => {
              window.location.href = "/privacy";
            }}
          >
            Privacy Policy
          </button>

          <button
            type="button"
            className="transition hover:text-[#00366c]"
            onClick={() => {
              window.location.href = "/resources";
            }}
          >
            Digital Disclosure
          </button>
        </div>
      </footer>

      <style>{`
        @keyframes scan {
          0% {
            left: -100%;
          }

          100% {
            left: 200%;
          }
        }

        @keyframes drawSignature {
          to {
            stroke-dashoffset: 0;
          }
        }

        @keyframes popIn {
          0% {
            opacity: 0;
            transform: scale(.5);
          }

          70% {
            transform: scale(1.1);
          }

          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}
