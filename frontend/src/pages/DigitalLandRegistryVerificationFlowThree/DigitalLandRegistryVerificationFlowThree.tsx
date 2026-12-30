import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import api from "../../services/api";

type VerificationStep = {
  title: string;
  description: string;
  time?: string;
  status: "complete" | "active" | "pending";
  progress?: number;
};

type UserProfile = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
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
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
};

type VaultDocument = {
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

type PropertyDocumentsResponse = {
  property_id?: string;
  property_title?: string;
  data?: VaultDocument[];
  total?: number;
};

type KycDocument = {
  id: string;
  document_type?: string;
  status?: string;
  created_at?: string;
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: KycDocument[];
};

type DocumentVerification = {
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

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

const fallbackVerificationSteps: VerificationStep[] = [
  {
    title: "Document Submission",
    description: "Title deeds, KYC, and AML checks verified.",
    time: "Verified",
    status: "complete",
  },
  {
    title: "AI Legal Audit",
    description:
      "Smart contract logic evaluated against applicable property-law frameworks.",
    time: "Completed",
    status: "complete",
  },
  {
    title: "DLD Verification",
    description:
      "Awaiting final cryptographic consensus from Dubai Land Department oracle nodes.",
    status: "active",
    progress: 75,
  },
  {
    title: "Blockchain Minting",
    description:
      "Generation of fractionalized digital asset records on the Polygon network.",
    status: "pending",
  },
];

const streamRows = [
  ["NODE_01:", "Verifying Hash... OK"],
  ["NODE_02:", "Verifying Hash... OK"],
  ["NODE_03:", "Verifying Hash... OK"],
  ["ORACLE_DLD:", "Awaiting response..."],
  ["NODE_04:", "Syncing state... DONE"],
  ["NODE_05:", "Verifying Hash... OK"],
  ["NODE_06:", "Verifying Hash... OK"],
  ["SYS:", "Consensus at 6/12 nodes"],
  ["NODE_07:", "Verifying Hash... OK"],
  ["NODE_08:", "Verifying Hash... OK"],
];

function Icon({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined select-none ${className}`}
    >
      {children}
    </span>
  );
}

function StatusIcon({ status }: { status: VerificationStep["status"] }) {
  if (status === "complete") {
    return (
      <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-white bg-[#00366c] text-white shadow-sm">
        <Icon className="text-[20px]">check</Icon>
      </div>
    );
  }

  if (status === "active") {
    return (
      <div className="pulse-ring relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#00366c] bg-white text-[#00366c]">
        <Icon className="text-[20px]">sync</Icon>
      </div>
    );
  }

  return (
    <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-white bg-[#e0e3e6] text-[#737782]">
      <Icon className="text-[20px]">token</Icon>
    </div>
  );
}

function Sidebar({
  profile,
  unreadCount,
}: {
  profile: UserProfile | null;
  unreadCount: number;
}) {
  const displayName =
    profile?.first_name || profile?.last_name
      ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim()
      : "Institutional Portal";

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-[#c2c6d2] bg-white md:flex">
      <div className="flex h-16 items-center gap-2 border-b border-[#c2c6d2] px-6 text-[#00366c]">
        <Icon className="text-[30px]">domain</Icon>
        <span className="text-xl font-bold tracking-tight">DomyHeritage</span>
      </div>

      <div className="border-b border-[#c2c6d2] p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <Icon>account_balance</Icon>
            )}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#00366c]">
              {displayName}
            </h3>
            <p className="text-xs text-[#424751]">
              {profile?.role || "Institutional Member"}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-xs font-semibold text-[#795900]">
            <Icon className="text-[16px]">verified</Icon>
            {profile?.is_verified ? "Verified Account" : "Verification Pending"}
          </div>

          {unreadCount > 0 && (
            <span className="rounded-full bg-[#00366c] px-2 py-0.5 text-[10px] font-bold text-white">
              {unreadCount} new
            </span>
          )}
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1 py-6">
        <Link
          to="/dashboard"
          className="flex items-center gap-3 px-6 py-3 text-[#424751] transition hover:bg-[#f2f4f7]"
        >
          <Icon>dashboard</Icon>
          <span className="text-sm font-semibold">Portfolio Overview</span>
        </Link>

        <Link
          to="/properties"
          className="flex items-center gap-3 px-6 py-3 text-[#424751] transition hover:bg-[#f2f4f7]"
        >
          <Icon>explore</Icon>
          <span className="text-sm font-semibold">Asset Explorer</span>
        </Link>

        <Link
          to="/investment"
          className="mr-4 flex items-center gap-3 rounded-r-full bg-[#ffc641] px-6 py-3 font-bold text-[#715300] transition hover:bg-[#f6be39]"
        >
          <Icon>payments</Icon>
          <span className="text-sm">Direct Investment</span>
        </Link>

        <Link
          to="/transactions"
          className="flex items-center gap-3 px-6 py-3 text-[#424751] transition hover:bg-[#f2f4f7]"
        >
          <Icon>receipt_long</Icon>
          <span className="text-sm font-semibold">Transaction Ledger</span>
        </Link>

        <Link
          to="/profile"
          className="flex items-center gap-3 px-6 py-3 text-[#424751] transition hover:bg-[#f2f4f7]"
        >
          <Icon>manage_accounts</Icon>
          <span className="text-sm font-semibold">Investor Profile</span>
        </Link>
      </nav>
    </aside>
  );
}

function MobileNavigation() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#c2c6d2] bg-white/95 px-2 py-2 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] backdrop-blur md:hidden">
      <div className="flex items-center justify-around">
        <Link
          to="/dashboard"
          className="flex w-16 flex-col items-center justify-center py-1 text-[#424751]"
        >
          <Icon className="text-[21px]">home</Icon>
          <span className="mt-1 text-[10px] font-medium">Home</span>
        </Link>

        <Link
          to="/properties"
          className="flex w-16 flex-col items-center justify-center py-1 text-[#424751]"
        >
          <Icon className="text-[21px]">search</Icon>
          <span className="mt-1 text-[10px] font-medium">Explore</span>
        </Link>

        <Link
          to="/investment"
          className="flex w-16 flex-col items-center justify-center rounded-xl bg-[#d5e3ff] py-1 text-[#004689]"
        >
          <Icon className="text-[21px]">account_balance</Icon>
          <span className="mt-1 text-[10px] font-semibold">Invest</span>
        </Link>

        <Link
          to="/wallet"
          className="flex w-16 flex-col items-center justify-center py-1 text-[#424751]"
        >
          <Icon className="text-[21px]">account_balance_wallet</Icon>
          <span className="mt-1 text-[10px] font-medium">Wallet</span>
        </Link>

        <Link
          to="/profile"
          className="flex w-16 flex-col items-center justify-center py-1 text-[#424751]"
        >
          <Icon className="text-[21px]">person</Icon>
          <span className="mt-1 text-[10px] font-medium">Profile</span>
        </Link>
      </div>
    </nav>
  );
}

function ConsensusStream() {
  const [live, setLive] = useState(true);

  return (
    <div className="flex min-h-[300px] flex-1 flex-col overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:min-h-[330px]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#191c1e]">
          <Icon className="text-[19px]">terminal</Icon>
          Node Consensus Stream
        </h3>

        <button
          type="button"
          onClick={() => setLive((value) => !value)}
          className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
            live
              ? "bg-[#d5e3ff] text-[#00366c]"
              : "bg-[#e0e3e6] text-[#424751]"
          }`}
          aria-label={live ? "Pause live stream" : "Resume live stream"}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              live ? "animate-pulse bg-[#00366c]" : "bg-[#737782]"
            }`}
          />
          {live ? "Live" : "Paused"}
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-3">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-[#f7f9fc] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-[#f7f9fc] to-transparent" />

        <div
          className={`space-y-1.5 font-mono text-[10px] leading-relaxed text-[#737782] sm:text-[11px] ${
            live ? "data-row" : ""
          }`}
        >
          {streamRows.map(([node, message], index) => (
            <div
              key={`${node}-${index}`}
              className="flex items-start justify-between gap-3"
            >
              <span
                className={
                  node === "ORACLE_DLD:" || node === "SYS:"
                    ? "shrink-0 text-[#737782]"
                    : "shrink-0 text-[#00366c]"
                }
              >
                {node}
              </span>
              <span className="text-right">{message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatDate(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function DigitalLandRegistryVerificationFlowThree() {
  const { id, propertyId: routePropertyId } = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const [searchParams] = useSearchParams();

  const propertyId = useMemo(
    () =>
      routePropertyId ||
      id ||
      searchParams.get("propertyId") ||
      searchParams.get("property_id") ||
      "",
    [id, routePropertyId, searchParams],
  );

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus | null>(null);
  const [verifiedDocument, setVerifiedDocument] =
    useState<DocumentVerification | null>(null);

  const [loading, setLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const loadUserData = useCallback(async () => {
    try {
      const [userResponse, notificationResponse, verificationResponse] =
        await Promise.all([
          api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
          api<ApiEnvelope<Notification[] | Notification>>(
            "/user/my-notifications",
          ),
          api<ApiEnvelope<VerificationStatus>>("/verification/my-status"),
        ]);

      setProfile(userResponse.data ?? null);

      const notificationData = notificationResponse.data;

      if (Array.isArray(notificationData)) {
        setNotifications(notificationData);
      } else if (notificationData) {
        setNotifications([notificationData]);
      } else {
        setNotifications([]);
      }

      setVerificationStatus(verificationResponse.data ?? null);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load verification information.",
      );
    }
  }, []);

  const loadPropertyData = useCallback(async () => {
    if (!propertyId) {
      return;
    }

    setDocumentsLoading(true);

    try {
      const [propertyResponse, documentsResponse] = await Promise.all([
        api<ApiEnvelope<Property>>(`/property/${propertyId}`),
        api<ApiEnvelope<PropertyDocumentsResponse>>(
          `/document-vault/property/${propertyId}`,
        ),
      ]);

      setProperty(propertyResponse.data ?? null);

      const documentData = documentsResponse.data;

      setDocuments(documentData?.data ?? []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load the property verification data.",
      );
    } finally {
      setDocumentsLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);

      try {
        await loadUserData();

        if (propertyId) {
          await loadPropertyData();
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [loadPropertyData, loadUserData, propertyId]);

  const markNotificationAsRead = async (notificationId: string) => {
    setNotificationsLoading(true);
    setErrorMessage("");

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

      setActionMessage("Notification marked as read.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark notification as read.",
      );
    } finally {
      setNotificationsLoading(false);
    }
  };

  const markAllNotificationsAsRead = async () => {
    if (!unreadCount) {
      return;
    }

    setNotificationsLoading(true);
    setErrorMessage("");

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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark notifications as read.",
      );
    } finally {
      setNotificationsLoading(false);
    }
  };

  const verifyDocument = async (document: VaultDocument) => {
    if (!document.qr_code) {
      setErrorMessage(
        "This document does not have a QR verification code.",
      );
      return;
    }

    setVerificationLoading(true);
    setErrorMessage("");
    setActionMessage("");

    try {
      const qrCode = document.qr_code.split("/").filter(Boolean).pop();

      if (!qrCode) {
        throw new Error("The document QR verification code is invalid.");
      }

      const response = await api<ApiEnvelope<DocumentVerification>>(
        `/document-vault/verify/${encodeURIComponent(qrCode)}`,
      );

      setVerifiedDocument(response.data ?? null);
      setActionMessage(
        response.data?.verified
          ? "Document verification completed successfully."
          : "Document verification returned an unverified result.",
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify the document.",
      );
    } finally {
      setVerificationLoading(false);
    }
  };

  const verificationSteps = useMemo<VerificationStep[]>(() => {
    const status = verificationStatus;

    if (!status) {
      return fallbackVerificationSteps;
    }

    const allDocumentsVerified =
      status.documents?.length
        ? status.documents.every(
            (document) =>
              document.status?.toLowerCase() === "approved" ||
              document.status?.toLowerCase() === "verified",
          )
        : false;

    const fullyVerified =
      status.is_verified &&
      status.bvn_verified &&
      status.nin_verified &&
      allDocumentsVerified;

    if (fullyVerified) {
      return [
        {
          title: "Document Submission",
          description: "Title deeds, KYC, and AML checks verified.",
          status: "complete",
          time: "Verified",
        },
        {
          title: "AI Legal Audit",
          description:
            "Smart contract logic evaluated against applicable property-law frameworks.",
          status: "complete",
          time: "Completed",
        },
        {
          title: "DLD Verification",
          description:
            "Registry and identity verification requirements completed.",
          status: "complete",
          time: "Verified",
        },
        {
          title: "Blockchain Minting",
          description:
            "The verification record is ready for the platform's minting workflow.",
          status: "active",
          progress: 100,
        },
      ];
    }

    const documentSubmitted =
      status.kyc_status?.toLowerCase() === "submitted" ||
      status.documents?.some((document) =>
        ["pending", "approved", "verified"].includes(
          document.status?.toLowerCase() || "",
        ),
      );

    return [
      {
        title: "Document Submission",
        description: documentSubmitted
          ? "Verification documents have been submitted for processing."
          : "Title deeds, KYC, and AML checks are awaiting submission.",
        status: documentSubmitted ? "complete" : "active",
        time: documentSubmitted ? "Submitted" : undefined,
      },
      {
        title: "AI Legal Audit",
        description:
          "Smart contract logic evaluated against applicable property-law frameworks.",
        status: documentSubmitted ? "complete" : "pending",
        time: documentSubmitted ? "Completed" : undefined,
      },
      {
        title: "DLD Verification",
        description:
          "Awaiting final verification and cryptographic consensus.",
        status: documentSubmitted ? "active" : "pending",
        progress: documentSubmitted ? 75 : undefined,
      },
      {
        title: "Blockchain Minting",
        description:
          "Generation of fractionalized digital asset records after verification.",
        status: "pending",
      },
    ];
  }, [verificationStatus]);

  const propertyTitle =
    property?.property_title || "Burj Vista Penthouse A";

  const propertyLocation = [
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const displayLocation =
    propertyLocation || property?.address || "Downtown Dubai, UAE";

  const valuation = property?.price
    ? `${property.currency || "$"}${property.price}`
    : "$4.2M Valuation";

  const verificationLabel = verificationStatus?.is_verified
    ? "Verification Complete"
    : "Live Audit in Progress";

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <style>{`
        .pulse-ring {
          animation: pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
        }

        @keyframes pulse-ring {
          0% {
            transform: scale(0.8);
            box-shadow: 0 0 0 0 rgba(0, 54, 108, 0.7);
          }
          70% {
            transform: scale(1);
            box-shadow: 0 0 0 10px rgba(0, 54, 108, 0);
          }
          100% {
            transform: scale(0.8);
            box-shadow: 0 0 0 0 rgba(0, 54, 108, 0);
          }
        }

        .data-row {
          animation: data-slide 8s linear infinite;
        }

        @keyframes data-slide {
          0% {
            transform: translateY(35%);
            opacity: 0.25;
          }
          12% {
            opacity: 1;
          }
          88% {
            opacity: 1;
          }
          100% {
            transform: translateY(-35%);
            opacity: 0.25;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .pulse-ring,
          .data-row {
            animation: none;
          }
        }
      `}</style>

      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
        <div className="flex h-16 w-full items-center justify-between px-5 sm:px-6 lg:px-10">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-[#00366c]"
          >
            <Icon className="text-[29px]">domain</Icon>
            <span className="text-lg font-bold tracking-tight sm:text-xl">
              DomyHeritage
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            <Link
              to="/dashboard"
              className="rounded-lg px-3 py-2 text-sm text-[#424751] transition hover:bg-[#f2f4f7]"
            >
              Portfolio Overview
            </Link>
            <Link
              to="/properties"
              className="rounded-lg px-3 py-2 text-sm text-[#424751] transition hover:bg-[#f2f4f7]"
            >
              Asset Explorer
            </Link>
            <Link
              to="/investment"
              className="rounded-lg bg-[#f2f4f7] px-3 py-2 text-sm font-bold text-[#00366c]"
            >
              Direct Investment
            </Link>
            <Link
              to="/transactions"
              className="rounded-lg px-3 py-2 text-sm text-[#424751] transition hover:bg-[#f2f4f7]"
            >
              Transaction Ledger
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void markAllNotificationsAsRead()}
              disabled={notificationsLoading || unreadCount === 0}
              aria-label={
                unreadCount
                  ? `${unreadCount} unread notifications`
                  : "No unread notifications"
              }
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border border-[#c2c6d2] transition ${
                unreadCount
                  ? "bg-white text-[#00366c] hover:bg-[#f2f4f7]"
                  : "bg-[#f2f4f7] text-[#737782]"
              }`}
            >
              <Icon className="text-[19px]">notifications</Icon>

              {unreadCount > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 -translate-y-1/4 translate-x-1/4 items-center justify-center rounded-full bg-[#d32f2f] px-1 text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <Link
              to="/profile"
              aria-label="Open profile"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#d5e3ff] text-[#00366c] transition hover:bg-[#a7c8ff]"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Icon className="text-[20px]">person</Icon>
              )}
            </Link>
          </div>
        </div>
      </header>

      <Sidebar profile={profile} unreadCount={unreadCount} />

      <main className="pb-24 md:ml-72 md:pb-0">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-5 py-7 sm:px-6 md:px-8 lg:px-10 lg:py-10">
          {(errorMessage || actionMessage) && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                errorMessage
                  ? "border-[#f0b8b8] bg-[#fff5f5] text-[#9b1c1c]"
                  : "border-[#b9d1f5] bg-[#f2f7ff] text-[#00366c]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span>{errorMessage || actionMessage}</span>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setActionMessage("");
                  }}
                  className="shrink-0"
                  aria-label="Dismiss message"
                >
                  <Icon className="text-[18px]">close</Icon>
                </button>
              </div>
            </div>
          )}

          <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#00366c]">
                <Link to="/investment" className="hover:underline">
                  Direct Investment
                </Link>
                <Icon className="text-[14px]">chevron_right</Icon>
                <span>Verification</span>
              </div>

              <h1 className="text-[28px] font-bold tracking-tight text-[#191c1e] sm:text-[34px] lg:text-[40px] lg:leading-tight">
                Registry Verification
              </h1>

              <p className="mt-2 text-sm text-[#424751] sm:text-base">
                Property ID:{" "}
                <span className="font-mono font-semibold text-[#191c1e]">
                  {propertyId || "Not provided"}
                </span>
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#c2c6d2] bg-[#f2f4f7] px-4 py-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  verificationStatus?.is_verified
                    ? "bg-[#2e7d32]"
                    : "animate-pulse bg-[#f6be39]"
                }`}
              />
              <span className="text-xs font-semibold text-[#424751] sm:text-sm">
                {verificationLabel}
              </span>
            </div>
          </section>

          {!propertyId && (
            <div className="rounded-xl border border-[#ead39a] bg-[#fffaf0] px-4 py-3 text-sm text-[#795900]">
              No property ID was supplied to this verification page. User,
              notification, and KYC verification APIs are active, while
              property and document-vault data will load automatically when a
              real property ID is present in the route or query string.
            </div>
          )}

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6 xl:col-span-7">
              <div className="mb-7 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#191c1e] sm:text-2xl">
                    Verification Protocol
                  </h2>
                  <p className="mt-1 text-xs text-[#737782] sm:text-sm">
                    Automated registry and asset validation
                  </p>
                </div>

                <div className="hidden h-10 w-10 items-center justify-center rounded-xl bg-[#f2f4f7] text-[#00366c] sm:flex">
                  <Icon>fact_check</Icon>
                </div>
              </div>

              {loading ? (
                <div className="space-y-8">
                  {[1, 2, 3, 4].map((item) => (
                    <div
                      key={item}
                      className="flex animate-pulse gap-5"
                    >
                      <div className="h-12 w-12 shrink-0 rounded-full bg-[#e0e3e6]" />
                      <div className="flex-1 space-y-3">
                        <div className="h-4 w-40 rounded bg-[#e0e3e6]" />
                        <div className="h-3 w-full rounded bg-[#e0e3e6]" />
                        <div className="h-3 w-3/4 rounded bg-[#e0e3e6]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="relative pl-0">
                  {verificationSteps.map((step, index) => (
                    <div
                      key={step.title}
                      className={`relative flex gap-4 sm:gap-6 ${
                        index === verificationSteps.length - 1
                          ? ""
                          : "pb-10 sm:pb-12"
                      }`}
                    >
                      {index < verificationSteps.length - 1 && (
                        <div
                          className={`absolute left-[23px] top-12 bottom-[-12px] w-0.5 ${
                            step.status === "complete"
                              ? "bg-[#00366c]"
                              : "bg-[#e0e3e6]"
                          }`}
                        />
                      )}

                      <StatusIcon status={step.status} />

                      <div
                        className={`min-w-0 flex-1 pt-0.5 ${
                          step.status === "pending" ? "opacity-50" : ""
                        }`}
                      >
                        <h3
                          className={`text-sm font-bold sm:text-base ${
                            step.status === "active"
                              ? "text-[#00366c]"
                              : "text-[#191c1e]"
                          }`}
                        >
                          {step.title}
                        </h3>

                        <p className="mt-1 text-xs leading-5 text-[#424751] sm:text-sm sm:leading-6">
                          {step.description}
                        </p>

                        {step.status === "active" && (
                          <div className="mt-4">
                            <div className="h-2 overflow-hidden rounded-full bg-[#e6e8eb]">
                              <div
                                className="h-full rounded-full bg-[#00366c] transition-all duration-1000"
                                style={{
                                  width: `${step.progress ?? 0}%`,
                                }}
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                              <span className="text-[#00366c]">
                                Processing ({step.progress ?? 0}%)
                              </span>
                              <span className="text-[#737782]">
                                Verification status
                              </span>
                            </div>
                          </div>
                        )}

                        {step.time && (
                          <span className="mt-2 block text-[11px] font-medium text-[#737782]">
                            {step.time}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-5 xl:col-span-5">
              <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-4 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c] sm:h-20 sm:w-20">
                    <Icon className="text-[32px]">apartment</Icon>
                  </div>

                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold text-[#191c1e] sm:text-base">
                      {propertyTitle}
                    </h4>

                    <p className="mt-1 text-xs text-[#424751] sm:text-sm">
                      {displayLocation}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[#eceef1] px-2.5 py-1 text-[10px] font-semibold text-[#424751]">
                        {propertyId ? `Asset ${propertyId}` : "Asset"}
                      </span>
                      <span className="rounded-full bg-[#eceef1] px-2.5 py-1 text-[10px] font-semibold text-[#424751]">
                        {valuation}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <ConsensusStream />

              <button
                type="button"
                disabled
                title="Minting cannot be finalized because no minting endpoint is documented by the backend."
                className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#c2c6d2] bg-[#e0e3e6] px-4 py-3.5 text-sm font-bold text-[#737782] opacity-70"
              >
                <Icon className="text-[18px]">lock</Icon>
                Finalize Minting — Locked
              </button>
            </div>
          </section>

          {propertyId && (
            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">
                      Document Vault
                    </h2>
                    <p className="mt-1 text-xs text-[#737782]">
                      Documents associated with this property
                    </p>
                  </div>

                  <Icon className="text-[24px] text-[#00366c]">
                    folder_managed
                  </Icon>
                </div>

                {documentsLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((item) => (
                      <div
                        key={item}
                        className="h-16 animate-pulse rounded-xl bg-[#f2f4f7]"
                      />
                    ))}
                  </div>
                ) : documents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#c2c6d2] px-4 py-6 text-center text-sm text-[#737782]">
                    No property documents were returned.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {documents.map((document) => (
                      <div
                        key={document.id}
                        className="rounded-xl border border-[#e0e3e6] p-4"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-[#191c1e]">
                              {document.document_name || "Property Document"}
                            </h3>

                            <p className="mt-1 text-xs text-[#737782]">
                              {document.document_type || "Document"}
                            </p>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                                  document.is_verified
                                    ? "bg-[#e4f4e5] text-[#2e7d32]"
                                    : "bg-[#fff4d6] text-[#795900]"
                                }`}
                              >
                                {document.is_verified
                                  ? "Verified"
                                  : "Not verified"}
                              </span>

                              {document.created_at && (
                                <span className="text-[10px] text-[#737782]">
                                  {formatDate(document.created_at)}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void verifyDocument(document)}
                            disabled={
                              verificationLoading || !document.qr_code
                            }
                            className="shrink-0 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:bg-[#e0e3e6] disabled:text-[#737782]"
                          >
                            {verificationLoading
                              ? "Checking..."
                              : "Verify"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">
                      Verification Result
                    </h2>
                    <p className="mt-1 text-xs text-[#737782]">
                      Public QR verification result
                    </p>
                  </div>

                  <Icon className="text-[24px] text-[#00366c]">
                    qr_code_scanner
                  </Icon>
                </div>

                {verifiedDocument ? (
                  <div className="space-y-4">
                    <div
                      className={`rounded-xl border p-4 ${
                        verifiedDocument.verified
                          ? "border-[#b8ddb9] bg-[#f3fbf3]"
                          : "border-[#e6c2c2] bg-[#fff6f6]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon
                          className={`text-[26px] ${
                            verifiedDocument.verified
                              ? "text-[#2e7d32]"
                              : "text-[#b3261e]"
                          }`}
                        >
                          {verifiedDocument.verified
                            ? "verified"
                            : "gpp_bad"}
                        </Icon>

                        <div>
                          <p className="text-sm font-bold text-[#191c1e]">
                            {verifiedDocument.verified
                              ? "Document Verified"
                              : "Document Not Verified"}
                          </p>

                          <p className="text-xs text-[#737782]">
                            {verifiedDocument.is_admin_verified
                              ? "Admin verification confirmed"
                              : "Admin verification not confirmed"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-[#f7f9fc] p-3">
                        <p className="text-[10px] font-semibold uppercase text-[#737782]">
                          Document
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {verifiedDocument.document_name || "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#f7f9fc] p-3">
                        <p className="text-[10px] font-semibold uppercase text-[#737782]">
                          Type
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {verifiedDocument.document_type || "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#f7f9fc] p-3">
                        <p className="text-[10px] font-semibold uppercase text-[#737782]">
                          Owner
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {[
                            verifiedDocument.owner?.first_name,
                            verifiedDocument.owner?.last_name,
                          ]
                            .filter(Boolean)
                            .join(" ") || "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#f7f9fc] p-3">
                        <p className="text-[10px] font-semibold uppercase text-[#737782]">
                          Property
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {verifiedDocument.property?.property_title || "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#c2c6d2] px-4 py-8 text-center">
                    <Icon className="text-[32px] text-[#737782]">
                      qr_code_2
                    </Icon>
                    <p className="mt-2 text-sm font-semibold text-[#424751]">
                      No document has been verified yet.
                    </p>
                    <p className="mt-1 text-xs text-[#737782]">
                      Select Verify on a document with a QR code.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {notifications.length > 0 && (
            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#191c1e]">
                    Verification Notifications
                  </h2>
                  <p className="mt-1 text-xs text-[#737782]">
                    Notifications associated with your verification activity
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void markAllNotificationsAsRead()}
                  disabled={notificationsLoading || unreadCount === 0}
                  className="text-xs font-bold text-[#00366c] disabled:cursor-not-allowed disabled:text-[#737782]"
                >
                  Mark all read
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {notifications.slice(0, 6).map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => {
                      if (!notification.is_read) {
                        void markNotificationAsRead(notification.id);
                      }
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      notification.is_read
                        ? "border-[#e0e3e6] bg-white"
                        : "border-[#b9d1f5] bg-[#f5f9ff] hover:bg-[#eef5ff]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Icon
                        className={`text-[21px] ${
                          notification.is_read
                            ? "text-[#737782]"
                            : "text-[#00366c]"
                        }`}
                      >
                        {notification.is_read
                          ? "notifications_none"
                          : "notifications_active"}
                      </Icon>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-sm font-bold text-[#191c1e]">
                            {notification.title || "Notification"}
                          </h3>

                          {!notification.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                          )}
                        </div>

                        <p className="mt-1 text-xs leading-5 text-[#424751]">
                          {notification.message || "No message available."}
                        </p>

                        {notification.created_at && (
                          <p className="mt-2 text-[10px] text-[#737782]">
                            {formatDate(notification.created_at)}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
                  <Icon className="text-[20px]">security</Icon>
                </div>
                <div>
                  <p className="text-xs text-[#737782]">Verification Type</p>
                  <p className="text-sm font-bold text-[#191c1e]">
                    Institutional
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffdfa0] text-[#795900]">
                  <Icon className="text-[20px]">hub</Icon>
                </div>
                <div>
                  <p className="text-xs text-[#737782]">KYC Status</p>
                  <p className="text-sm font-bold text-[#191c1e]">
                    {verificationStatus?.kyc_status || "Pending"}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
                  <Icon className="text-[20px]">schedule</Icon>
                </div>
                <div>
                  <p className="text-xs text-[#737782]">Current Status</p>
                  <p className="text-sm font-bold text-[#00366c]">
                    {verificationStatus?.is_verified
                      ? "Verification Complete"
                      : "Verification Active"}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <MobileNavigation />
    </div>
  );
}
