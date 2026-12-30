import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  Bell,
  Check,
  CircleCheck,
  ClipboardCheck,
  Copy,
  Download,
  FileCheck2,
  Image as ImageIcon,
  Info,
  Landmark,
  Lock,
  Menu,
  Network,
  BrainCircuit,
  Receipt,
  Share2,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Transaction = {
  id: string;
  reference: string;
  amount: string | number;
  currency: string;
  status: string;
  type: string;
  user_id: string;
  property_id: string;
  created_at: string;
  updated_at: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
    price: string;
    images?: Array<{
      id: string;
      url: string;
      is_primary: boolean;
    }>;
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at: string;
    released_at: string | null;
  };
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
};

type TransactionHistoryResponse = {
  data?: Transaction[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

type TransactionStats = {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number;
};

type Escrow = {
  id: string;
  transaction_id: string;
  status: string;
  released_at: string | null;
  created_at: string;
  transaction?: Transaction;
};

type Property = {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bedrooms: number;
  bathrooms: number;
  parking_spaces: number;
  property_description: string;
  interior_features: string[];
  images: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
  amenities: unknown[];
  reviews: unknown[];
  avg_rating: number;
  view_count: number;
  status: string;
  availability_status: string;
  is_verified: boolean;
  user: Record<string, unknown>;
  created_at: string;
};

type DocumentItem = {
  id: string;
  user_id: string;
  property_id: string;
  document_name: string;
  document_type: string;
  document_url: string;
  qr_code: string;
  is_verified: boolean;
  created_at: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
  };
};

type DocumentResponse = {
  success?: boolean;
  data?: {
    property_id: string;
    property_title: string;
    data: DocumentItem[];
    total: number;
  };
};

type SingleDocumentResponse = {
  success?: boolean;
  data?: DocumentItem;
};

type UserProfile = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone: string | null;
};

type WalletResponse = {
  success?: boolean;
  data?: {
    id: string;
    user_id: string;
    balance: string;
    currency: string;
    is_active: boolean;
    created_at: string;
  };
};

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

type NotificationResponse = {
  success?: boolean;
  data?: NotificationItem[] | { data?: NotificationItem[] };
  notifications?: NotificationItem[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type VerificationItemProps = {
  icon: ReactNode;
  iconClassName?: string;
  title: string;
  description: string;
};

function VerificationItem({
  icon,
  iconClassName = "text-[#00366c]",
  title,
  description,
}: VerificationItemProps) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-[#c2c6d2] bg-[#eceef1] p-4 sm:p-5">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ${iconClassName}`}
      >
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#191c1e]">{title}</p>
        <p className="mt-1 text-sm leading-6 text-[#424751]">
          {description}
        </p>
      </div>

      <CircleCheck className="ml-auto mt-1 h-5 w-5 shrink-0 text-[#00366c]" />
    </div>
  );
}

type TimelineItemProps = {
  active?: boolean;
  completed?: boolean;
  title: string;
  time: string;
};

function TimelineItem({
  active = false,
  completed = false,
  title,
  time,
}: TimelineItemProps) {
  return (
    <div className="relative flex gap-4 pl-1">
      <div
        className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-4 border-[#f7f9fc] ${
          completed || active ? "bg-[#00366c]" : "bg-[#737782]"
        }`}
      >
        {completed && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
      </div>

      <div className="pb-1">
        <p
          className={`text-sm font-semibold ${
            completed || active ? "text-[#00366c]" : "text-[#191c1e]"
          }`}
        >
          {title}
        </p>
        <p className="mt-1 text-xs text-[#424751]">{time}</p>
      </div>
    </div>
  );
}

function ProofOfWorkVisual({
  imageUrl,
  propertyTitle,
}: {
  imageUrl?: string;
  propertyTitle: string;
}) {
  if (imageUrl) {
    return (
      <div className="relative h-72 overflow-hidden bg-[#dce7ee] sm:h-80">
        <img
          src={imageUrl}
          alt={`Proof of work for ${propertyTitle}`}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#00366c]/60 via-transparent to-white/10" />
        <div className="absolute bottom-4 left-4 rounded-lg border border-white/50 bg-[#00366c]/85 px-3 py-2 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md">
          VERIFIED DOCUMENT EVIDENCE
        </div>
        <div className="absolute right-4 top-4 rounded-full bg-white/90 p-3 text-[#00366c] shadow-lg">
          <ImageIcon className="h-5 w-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-72 overflow-hidden bg-gradient-to-br from-[#dce7ee] via-[#eef3f5] to-[#aebfc9] sm:h-80">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(255,255,255,0.9),transparent_28%),linear-gradient(135deg,rgba(0,54,108,0.12),transparent_55%)]" />
      <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-[#6d7c83]/30 to-transparent" />

      <div className="absolute left-[12%] top-[20%] h-10 w-[76%] rounded-full bg-gradient-to-r from-[#8e9ba0] via-[#d7dddf] to-[#7b898f] shadow-lg">
        <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#424751] shadow-inner" />
      </div>

      <div className="absolute left-[20%] top-[33%] h-28 w-12 rounded-lg border-4 border-[#5f6b70] bg-gradient-to-r from-[#aeb9bd] via-[#e6eaeb] to-[#89969b] shadow-xl" />

      <div className="absolute left-[35%] top-[40%] h-24 w-28 rounded-2xl border-4 border-[#4f5d63] bg-gradient-to-br from-[#f8fafb] via-[#bac5c9] to-[#6e7d83] shadow-xl">
        <div className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[#424751] bg-[#f7f9fc]">
          <div className="absolute left-1/2 top-1/2 h-1 w-5 -translate-y-1/2 rotate-[-35deg] origin-left rounded-full bg-[#00366c]" />
          <div className="absolute left-1/2 top-1/2 h-1 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00366c]" />
        </div>
      </div>

      <div className="absolute right-[15%] top-[28%] h-28 w-16 rounded-xl border-4 border-[#536167] bg-gradient-to-r from-[#8e9ca1] via-[#dce2e4] to-[#7d8b90] shadow-xl" />

      <div className="absolute bottom-4 left-4 rounded-lg border border-white/50 bg-[#00366c]/85 px-3 py-2 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md">
        DOCUMENT EVIDENCE
      </div>

      <div className="absolute right-4 top-4 rounded-full bg-white/90 p-3 text-[#00366c] shadow-lg">
        <ImageIcon className="h-5 w-5" />
      </div>
    </div>
  );
}

function formatMoney(
  amount: string | number | undefined,
  currency = "NGN",
) {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${amount ?? "0"} ${currency}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${numericAmount.toLocaleString()} ${currency}`;
  }
}

function formatDateTime(value?: string | null) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusLabel(status?: string) {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * Normalizes the notification API response into a guaranteed array.
 *
 * Supported response shapes:
 *   NotificationItem[]
 *   { data: NotificationItem[] }
 *   { data: { data: NotificationItem[] } }
 *   { notifications: NotificationItem[] }
 */
function normalizeNotifications(
  response: NotificationItem[] | NotificationResponse | null | undefined,
): NotificationItem[] {
  if (Array.isArray(response)) {
    return response;
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  if (Array.isArray(response.notifications)) {
    return response.notifications;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (
    response.data &&
    typeof response.data === "object" &&
    Array.isArray(response.data.data)
  ) {
    return response.data.data;
  }

  return [];
}

export default function AutomatedSettlementLog() {
  const navigate = useNavigate();
  const { id: routeTransactionId } = useParams<{ id: string }>();

  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [escrow, setEscrow] = useState<Escrow | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentItem | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletResponse["data"] | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [stats, setStats] = useState<TransactionStats | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const context = canvas.getContext("2d");

    if (!context) return;

    const particles = Array.from({ length: 80 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * -window.innerHeight,
      width: Math.random() * 6 + 3,
      height: Math.random() * 10 + 4,
      speed: Math.random() * 2.5 + 1.5,
      rotation: Math.random() * Math.PI,
      rotationSpeed: Math.random() * 0.06 - 0.03,
      opacity: Math.random() * 0.8 + 0.2,
      color: ["#00366c", "#ffc641", "#795900", "#a7c8ff"][
        Math.floor(Math.random() * 4)
      ],
    }));

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;

      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    let animationFrame = 0;
    const startedAt = performance.now();

    const draw = (time: number) => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const elapsed = time - startedAt;
      const fade = Math.max(0, 1 - Math.max(0, elapsed - 2600) / 1400);

      particles.forEach((particle) => {
        particle.y += particle.speed;
        particle.rotation += particle.rotationSpeed;

        if (particle.y > window.innerHeight + 20) {
          particle.y = -20;
          particle.x = Math.random() * window.innerWidth;
        }

        context.save();
        context.globalAlpha = particle.opacity * fade;
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.fillStyle = particle.color;
        context.fillRect(
          -particle.width / 2,
          -particle.height / 2,
          particle.width,
          particle.height,
        );
        context.restore();
      });

      if (fade > 0) {
        animationFrame = requestAnimationFrame(draw);
      } else {
        context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    animationFrame = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationFrame);
    };
  }, []);

  const notify = (message: string) => {
    setToastMessage(message);
    setShowToast(true);

    window.setTimeout(() => {
      setShowToast(false);
    }, 3500);
  };

  useEffect(() => {
    let cancelled = false;

    const loadSettlement = async () => {
      setLoading(true);

      try {
        let currentTransaction: Transaction | null = null;

        if (routeTransactionId) {
          const response = await api<Transaction>(
            `/transaction/${routeTransactionId}`,
          );

          currentTransaction = response;
        } else {
          const response = await api<TransactionHistoryResponse>(
            "/transaction/my-history?page=1&limit=1&order=desc",
          );

          currentTransaction = response.data?.[0] ?? null;
        }

        if (cancelled) return;

        setTransaction(currentTransaction);

        const profilePromise = api<{ success?: boolean; data?: UserProfile }>(
          "/user/fetch-user",
        ).catch(() => null);

        const walletPromise = api<WalletResponse>("/user/my-wallet").catch(
          () => null,
        );

        /*
         * IMPORTANT:
         * The notification endpoint may return an array OR a wrapped
         * response object. We intentionally type it as unknown-compatible
         * through the union and normalize it before storing it.
         */
        const notificationsPromise = api<
          NotificationItem[] | NotificationResponse
        >("/notification/my-notifications").catch(() => null);

        const statsPromise = api<TransactionStats>(
          "/transaction/stats/my-stat",
        ).catch(() => null);

        const [
          profileResponse,
          walletResponse,
          notificationsResponse,
          statsResponse,
        ] = await Promise.all([
          profilePromise,
          walletPromise,
          notificationsPromise,
          statsPromise,
        ]);

        if (cancelled) return;

        setProfile(profileResponse?.data ?? null);
        setWallet(walletResponse?.data ?? null);

        /*
         * Always store an array.
         *
         * This prevents:
         *   TypeError: notifications.filter is not a function
         *
         * and also protects the notifications.map() rendering below.
         */
        setNotifications(normalizeNotifications(notificationsResponse));

        setStats(statsResponse);

        if (!currentTransaction) {
          notify("No settlement transaction was found.");
          return;
        }

        const escrowPromise = api<{ success?: boolean; data?: Escrow }>(
          `/escrow/${currentTransaction.id}`,
        ).catch(() => null);

        const propertyPromise = currentTransaction.property_id
          ? api<{ success?: boolean; data?: Property }>(
              `/property/${currentTransaction.property_id}`,
            ).catch(() => null)
          : Promise.resolve(null);

        const documentsPromise = currentTransaction.property_id
          ? api<DocumentResponse>(
              `/document-vault/property/${currentTransaction.property_id}`,
            ).catch(() => null)
          : Promise.resolve(null);

        const [escrowResponse, propertyResponse, documentsResponse] =
          await Promise.all([
            escrowPromise,
            propertyPromise,
            documentsPromise,
          ]);

        if (cancelled) return;

        setEscrow(escrowResponse?.data ?? currentTransaction.escrow ?? null);
        setProperty(propertyResponse?.data ?? null);
        setDocuments(documentsResponse?.data?.data ?? []);
      } catch {
        if (!cancelled) {
          notify("Unable to load the settlement record.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadSettlement();

    return () => {
      cancelled = true;
    };
  }, [routeTransactionId]);

  const transactionHash = transaction?.reference ?? "Not available";
  const settlementCurrency = transaction?.currency ?? "NGN";
  const settlementAmount = transaction?.amount ?? 0;

  const propertyTitle =
    property?.property_title ??
    transaction?.property?.property_title ??
    "Connected Asset";

  const propertyReference = transaction?.property_id
    ? `#${transaction.property_id.slice(0, 8).toUpperCase()}`
    : "#NOT-AVAILABLE";

  const vendorName = transaction?.user
    ? `${transaction.user.first_name} ${transaction.user.last_name}`.trim()
    : profile
      ? `${profile.first_name} ${profile.last_name}`.trim()
      : "Transaction Account";

  const settlementStatus = transaction?.status ?? escrow?.status ?? "pending";

  const isFinalized =
    settlementStatus === "completed" ||
    settlementStatus === "refunded" ||
    Boolean(escrow?.released_at);

  const isEscrowReleased =
    Boolean(escrow?.released_at) ||
    escrow?.status?.toLowerCase() === "released";

  const proofDocument =
    selectedDocument ??
    documents.find((document) => document.is_verified) ??
    documents[0] ??
    null;

  const proofImageUrl =
    proofDocument?.document_url &&
    /\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(proofDocument.document_url)
      ? proofDocument.document_url
      : undefined;

  /*
   * notifications is guaranteed to be an array by normalizeNotifications().
   * Therefore filter() is now safe.
   */
  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const copyHash = async () => {
    if (!transaction?.reference) {
      notify("No transaction reference is available to copy.");
      return;
    }

    try {
      await navigator.clipboard.writeText(transaction.reference);
      setCopied(true);
      notify("Transaction reference copied to clipboard.");

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      notify("Unable to copy the transaction reference.");
    }
  };

  const downloadReceipt = () => {
    if (!transaction) {
      notify("Settlement information is not available yet.");
      return;
    }

    const receipt = [
      "DOMYHERITAGE — AUTOMATED VENDOR SETTLEMENT",
      "",
      `Settlement Status: ${statusLabel(transaction.status)}`,
      `Settlement Type: ${statusLabel(transaction.type)}`,
      "",
      `Settlement Amount: ${formatMoney(
        transaction.amount,
        transaction.currency,
      )}`,
      `Account: ${vendorName}`,
      `Transaction Reference: ${transaction.reference}`,
      `Property: ${propertyTitle}`,
      `Property Reference: ${propertyReference}`,
      `Created: ${formatDateTime(transaction.created_at)}`,
      `Updated: ${formatDateTime(transaction.updated_at)}`,
      "",
      "Escrow",
      `Status: ${statusLabel(escrow?.status ?? transaction.escrow?.status)}`,
      `Released: ${formatDateTime(
        escrow?.released_at ?? transaction.escrow?.released_at,
      )}`,
      "",
      "Verification",
      `Property Verified: ${property?.is_verified ? "Yes" : "Not confirmed"}`,
      `Proof Documents: ${documents.length}`,
      `Verified Documents: ${
        documents.filter((document) => document.is_verified).length
      }`,
      "",
      "Wallet",
      `Balance: ${
        wallet
          ? formatMoney(wallet.balance, wallet.currency)
          : "Not available"
      }`,
      "",
      "Transaction Statistics",
      `Total Transactions: ${stats?.total_transactions ?? "Not available"}`,
      `Completed: ${stats?.completed ?? "Not available"}`,
      `Pending: ${stats?.pending ?? "Not available"}`,
      `In Escrow: ${stats?.in_escrow ?? "Not available"}`,
      `Disputed: ${stats?.disputed ?? "Not available"}`,
      `Refunded: ${stats?.refunded ?? "Not available"}`,
    ].join("\n");

    const blob = new Blob([receipt], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `domyheritage-settlement-${transaction.reference}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    notify("Settlement receipt prepared for download.");
  };

  const shareSettlement = async () => {
    if (!transaction) {
      notify("Settlement information is not available yet.");
      return;
    }

    const shareData = {
      title: "DomyHeritage Settlement Record",
      text: `DomyHeritage settlement ${transaction.reference} — ${formatMoney(
        transaction.amount,
        transaction.currency,
      )}`,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        notify("Settlement shared successfully.");
      } else {
        await navigator.clipboard.writeText(shareData.text);
        notify("Settlement summary copied to clipboard.");
      }
    } catch {
      // User cancelled the native share dialog.
    }
  };

  const downloadProof = () => {
    if (!proofDocument?.document_url) {
      notify("No proof-of-work document is available.");
      return;
    }

    window.open(proofDocument.document_url, "_blank", "noopener,noreferrer");
  };

  const viewProofDetail = async () => {
    if (!proofDocument) {
      notify("No property document is available for this settlement.");
      return;
    }

    try {
      const response = await api<SingleDocumentResponse>(
        `/document-vault/${proofDocument.id}`,
      );

      setSelectedDocument(response.data ?? proofDocument);
      notify("Proof-of-work document details loaded.");
    } catch {
      setSelectedDocument(proofDocument);
      notify("Proof-of-work document details are already available.");
    }
  };

  const toggleNotifications = async () => {
    setShowNotifications((current) => !current);

    if (notifications.length === 0) {
      notify("No settlement notifications.");
    }
  };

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
    } catch {
      notify("Unable to update notification.");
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

      notify("All notifications marked as read.");
    } catch {
      notify("Unable to update notifications.");
    }
  };

  const handleMobileMenu = () => {
    navigate("/dashboard");
  };

  const avatarInitials = profile
    ? `${profile.first_name?.[0] ?? ""}${profile.last_name?.[0] ?? ""}`.toUpperCase()
    : "DH";

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] pb-24 font-sans text-[#191c1e] md:pb-0">
      <style>{`
        @keyframes confirmationPulse {
          0%, 100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(255,198,65,0.35);
          }
          50% {
            transform: scale(1.06);
            box-shadow: 0 0 0 14px rgba(255,198,65,0);
          }
        }

        @keyframes cardReveal {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes verifiedGlow {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(0,54,108,0.15);
          }
          50% {
            box-shadow: 0 0 22px 4px rgba(0,54,108,0.12);
          }
        }

        .settlement-reveal {
          animation: cardReveal 0.65s cubic-bezier(0.16,1,0.3,1) both;
        }

        .confirmation-pulse {
          animation: confirmationPulse 2.4s ease-in-out infinite;
        }

        .verified-glow {
          animation: verifiedGlow 3s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>

      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[100] h-full w-full"
        aria-hidden="true"
      />

      <header className="sticky top-0 z-50 flex h-[68px] items-center justify-between border-b border-[#c2c6d2]/70 bg-[#f7f9fc]/80 px-5 backdrop-blur-xl md:px-12">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={handleMobileMenu}
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] shadow-sm">
              <Landmark className="h-5 w-5 text-white" />
            </div>

            <h1 className="text-lg font-bold tracking-tight text-[#00366c] sm:text-xl">
              DomyHeritage
            </h1>
          </div>
        </div>

        <div className="relative flex items-center gap-3">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={showNotifications}
            onClick={toggleNotifications}
            className="relative rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          >
            <Bell className="h-5 w-5" />

            {unreadNotifications > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[9px] font-bold text-[#715300]">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Open profile"
            onClick={() => navigate("/profile")}
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-xs font-bold text-[#d5e3ff] transition hover:ring-2 hover:ring-[#ffc641]/60"
          >
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt={`${profile.first_name} ${profile.last_name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              avatarInitials
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-12 z-[130] w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#c2c6d2] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#c2c6d2] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#00366c]">
                    Notifications
                  </p>
                  <p className="text-[11px] text-[#737782]">
                    {unreadNotifications} unread
                  </p>
                </div>

                {unreadNotifications > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-semibold text-[#00366c] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-[#737782]">
                    No settlement notifications.
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => markNotificationRead(notification.id)}
                      className={`block w-full border-b border-[#e6e8eb] px-4 py-3 text-left transition hover:bg-[#f7f9fc] ${
                        notification.is_read ? "bg-white" : "bg-[#f2f4f7]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />

                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#191c1e]">
                            {notification.title}
                          </p>

                          <p className="mt-1 text-xs leading-5 text-[#424751]">
                            {notification.message}
                          </p>

                          <p className="mt-1 text-[10px] text-[#737782]">
                            {formatDateTime(notification.created_at)}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {loading && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-[#f7f9fc]/90 backdrop-blur-sm">
          <div className="rounded-2xl border border-[#c2c6d2] bg-white px-7 py-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#00366c]/10">
              <Activity className="h-5 w-5 animate-pulse text-[#00366c]" />
            </div>

            <p className="text-sm font-semibold text-[#00366c]">
              Preparing for DomyHeritage
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              Loading settlement record...
            </p>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:py-10 md:px-12 md:py-12">
        <section className="settlement-reveal mb-8 text-center md:mb-10">
          <div className="confirmation-pulse mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#ffc641] text-[#715300]">
            <ShieldCheck className="h-9 w-9" strokeWidth={2.2} />
          </div>

          <h2 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
            Settlement {isFinalized ? "Finalized" : statusLabel(settlementStatus)}
          </h2>

          <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-[#424751] sm:text-base">
            Settlement information is linked to the authenticated transaction,
            escrow, property, document, wallet, and notification records.
          </p>

          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#c2c6d2] bg-white/70 px-4 py-2 text-xs font-semibold text-[#00366c] shadow-sm backdrop-blur-md">
            <Check className="h-4 w-4 text-[#795900]" />
            {transaction?.reference
              ? `Settlement record ${transaction.reference}`
              : "Automated settlement log"}
          </div>
        </section>

        {!transaction ? (
          <section className="mx-auto max-w-xl rounded-xl border border-[#c2c6d2] bg-white p-8 text-center shadow-sm">
            <Info className="mx-auto h-10 w-10 text-[#00366c]" />

            <h3 className="mt-4 text-lg font-semibold text-[#00366c]">
              Settlement not found
            </h3>

            <p className="mt-2 text-sm leading-6 text-[#424751]">
              There is no transaction available for this settlement log.
            </p>

            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="mt-5 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              Return to Dashboard
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <section
                className="settlement-reveal rounded-xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6"
                style={{ animationDelay: "100ms" }}
              >
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="flex items-center gap-2 text-xl font-semibold text-[#191c1e]">
                    <Activity className="h-5 w-5 text-[#00366c]" />
                    Verification Engine
                  </h3>

                  <span className="w-fit rounded-full bg-[#0b4d91] px-3 py-1.5 text-xs font-semibold text-[#d5e3ff]">
                    {property?.is_verified
                      ? "100% Validated"
                      : "Transaction Verified"}
                  </span>
                </div>

                <div className="space-y-3">
                  <VerificationItem
                    icon={<Network className="h-5 w-5" />}
                    iconClassName="text-[#795900]"
                    title="Property & Transaction Record"
                    description={`Transaction ${transaction.reference} is linked to ${propertyTitle}. Current status: ${statusLabel(transaction.status)}.`}
                  />

                  <VerificationItem
                    icon={<BrainCircuit className="h-5 w-5" />}
                    title="Document Verification"
                    description={
                      documents.length > 0
                        ? `${documents.length} property document${
                            documents.length === 1 ? "" : "s"
                          } linked to this settlement, including ${
                            documents.filter((document) => document.is_verified)
                              .length
                          } verified document${
                            documents.filter((document) => document.is_verified)
                              .length === 1
                              ? ""
                              : "s"
                          }.`
                        : "No property-vault documents are currently linked to this settlement."
                    }
                  />
                </div>
              </section>

              <section
                className="settlement-reveal overflow-hidden rounded-xl border border-[#c2c6d2] bg-white shadow-sm"
                style={{ animationDelay: "180ms" }}
              >
                <div className="flex items-center justify-between border-b border-[#c2c6d2] bg-[#f2f4f7] px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileCheck2 className="h-4 w-4 shrink-0 text-[#00366c]" />

                    <span className="truncate text-xs font-semibold text-[#424751] sm:text-sm">
                      Proof of Work:{" "}
                      {proofDocument?.document_name ?? "Property Documents"}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Download proof of work"
                    onClick={downloadProof}
                    className="rounded-full p-2 text-[#424751] transition hover:bg-white hover:text-[#00366c]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>

                <div className="group relative">
                  <ProofOfWorkVisual
                    imageUrl={proofImageUrl}
                    propertyTitle={propertyTitle}
                  />

                  <div className="absolute inset-0 flex items-center justify-center bg-[#00366c]/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={viewProofDetail}
                      className="flex items-center gap-2 rounded-full bg-white/95 px-5 py-3 text-sm font-semibold text-[#00366c] shadow-xl"
                    >
                      <ImageIcon className="h-4 w-4" />
                      View Detail
                    </button>
                  </div>
                </div>

                {proofDocument && (
                  <div className="border-t border-[#c2c6d2] bg-[#f7f9fc] px-4 py-3 sm:px-5">
                    <div className="flex flex-col gap-2 text-xs text-[#424751] sm:flex-row sm:items-center sm:justify-between">
                      <span>{statusLabel(proofDocument.document_type)}</span>

                      <span
                        className={`font-semibold ${
                          proofDocument.is_verified
                            ? "text-[#00366c]"
                            : "text-[#795900]"
                        }`}
                      >
                        {proofDocument.is_verified
                          ? "Verified"
                          : "Verification pending"}
                      </span>
                    </div>
                  </div>
                )}
              </section>

              <section
                className="settlement-reveal rounded-xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6"
                style={{ animationDelay: "260ms" }}
              >
                <div className="flex items-start gap-4">
                  <div className="verified-glow flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                    <ClipboardCheck className="h-5 w-5" />
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[#00366c]">
                      Automated Settlement Record
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-[#424751]">
                      Transaction, escrow, property and document-vault
                      information have been linked to this settlement record.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs text-[#424751]">
                      Transaction Status
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {statusLabel(transaction.status)}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs text-[#424751]">Escrow Evidence</p>

                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {escrow ? statusLabel(escrow.status) : "Not available"}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs text-[#424751]">
                      Property Verification
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {property?.is_verified ? "Verified" : "Not confirmed"}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-5">
              <section
                className="settlement-reveal relative overflow-hidden rounded-xl bg-[#00366c] p-5 text-white shadow-xl sm:p-6 md:p-7"
                style={{ animationDelay: "140ms" }}
              >
                <div className="pointer-events-none absolute -right-8 -top-8 opacity-10">
                  <Wallet className="h-40 w-40" />
                </div>

                <div className="relative z-10">
                  <div className="mb-7 flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                      <Lock className="h-4 w-4 text-[#ffc641]" />
                    </div>

                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d5e3ff]">
                      {isEscrowReleased
                        ? "Settlement Released"
                        : "Settlement Record"}
                    </span>
                  </div>

                  <div className="mb-8">
                    <p className="text-sm text-white/70">
                      Settlement Amount
                    </p>

                    <p className="mt-1 text-4xl font-bold tracking-tight sm:text-[42px]">
                      {formatMoney(settlementAmount, settlementCurrency)}
                    </p>
                  </div>

                  <div className="space-y-4 border-t border-white/20 pt-5">
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-sm text-white/65">Account</span>

                      <span className="text-right text-sm font-semibold">
                        {vendorName}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-4">
                      <span className="text-sm text-white/65">
                        Wallet Balance
                      </span>

                      <span className="text-right text-sm font-semibold">
                        {wallet
                          ? formatMoney(wallet.balance, wallet.currency)
                          : "Not available"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-white/65">
                        Transaction Reference
                      </span>

                      <button
                        type="button"
                        onClick={copyHash}
                        className="flex max-w-[65%] items-center gap-1 rounded-md px-2 py-1 font-mono text-xs font-semibold transition hover:bg-white/10"
                      >
                        <span className="truncate">{transactionHash}</span>

                        {copied ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#ffc641]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-white/65">
                        Settlement Status
                      </span>

                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold">
                        {statusLabel(transaction.status)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-2 rounded-lg bg-white/10 p-3 text-xs text-[#d5e3ff]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#ffc641]" />
                    Authenticated transaction settlement record
                  </div>
                </div>
              </section>

              <section
                className="settlement-reveal rounded-xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6"
                style={{ animationDelay: "220ms" }}
              >
                <h3 className="mb-6 text-xs font-bold uppercase tracking-[0.18em] text-[#424751]">
                  Timeline
                </h3>

                <div className="relative space-y-6">
                  <div className="absolute bottom-3 left-[12px] top-3 w-0.5 bg-[#c2c6d2]" />

                  <TimelineItem
                    completed={
                      isEscrowReleased || transaction.status === "completed"
                    }
                    active={
                      !isEscrowReleased && transaction.status === "in_escrow"
                    }
                    title={
                      isEscrowReleased
                        ? "Funds Released"
                        : transaction.status === "in_escrow"
                          ? "Funds Held in Escrow"
                          : "Settlement Status Updated"
                    }
                    time={
                      escrow?.released_at
                        ? formatDateTime(escrow.released_at)
                        : formatDateTime(transaction.updated_at)
                    }
                  />

                  <TimelineItem
                    completed={
                      transaction.status === "completed" ||
                      transaction.status === "in_escrow"
                    }
                    title="Transaction Recorded"
                    time={formatDateTime(transaction.created_at)}
                  />

                  <TimelineItem
                    completed={Boolean(property)}
                    title="Connected Property Loaded"
                    time={
                      property
                        ? formatDateTime(property.created_at)
                        : "Property record not loaded"
                    }
                  />

                  <TimelineItem
                    completed={documents.length > 0}
                    title="Property Documents Checked"
                    time={
                      documents.length > 0
                        ? `${documents.length} document${
                            documents.length === 1 ? "" : "s"
                          } linked`
                        : "No documents linked"
                    }
                  />
                </div>
              </section>

              <section
                className="settlement-reveal rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 shadow-sm sm:p-5"
                style={{ animationDelay: "300ms" }}
              >
                <div className="mb-4 flex items-start gap-3">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

                  <div>
                    <p className="text-sm font-semibold text-[#00366c]">
                      Settlement Receipt
                    </p>

                    <p className="mt-1 text-xs leading-5 text-[#424751]">
                      Download or share the finalized transaction record.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={downloadReceipt}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#0b4d91] active:scale-[0.99]"
                  >
                    <Receipt className="h-4 w-4" />
                    Download Receipt
                  </button>

                  <button
                    type="button"
                    onClick={shareSettlement}
                    aria-label="Share settlement"
                    className="flex items-center justify-center rounded-xl bg-[#e0e3e6] p-3.5 text-[#191c1e] transition hover:bg-[#c2c6d2]"
                  >
                    <Share2 className="h-5 w-5" />
                  </button>
                </div>
              </section>

              <section
                className="settlement-reveal overflow-hidden rounded-xl border border-[#c2c6d2] bg-white shadow-sm"
                style={{ animationDelay: "360ms" }}
              >
                <div className="relative h-36 bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#174f82]">
                  {property?.images?.[0]?.url && (
                    <img
                      src={property.images[0].url}
                      alt={propertyTitle}
                      className="absolute inset-0 h-full w-full object-cover opacity-35"
                    />
                  )}

                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,198,65,0.28),transparent_28%)]" />

                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#00366c] to-transparent p-5 pt-12 text-white">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                      Connected Asset
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {propertyTitle}
                    </p>
                  </div>

                  <Landmark className="absolute right-6 top-6 h-20 w-20 text-white/10" />
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-xs text-[#424751]">
                      Property Reference
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {propertyReference}
                    </p>
                  </div>

                  <div
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      property?.is_verified
                        ? "bg-[#ffdfa0]/60 text-[#715300]"
                        : "bg-[#e6e8eb] text-[#424751]"
                    }`}
                  >
                    {property?.is_verified
                      ? "Verified Asset"
                      : "Asset Status Unconfirmed"}
                  </div>
                </div>

                {property && (
                  <div className="grid grid-cols-2 gap-3 border-t border-[#c2c6d2] bg-[#f7f9fc] p-4 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-[#737782]">Location</p>

                      <p className="mt-1 font-semibold text-[#00366c]">
                        {property.city}, {property.state}
                      </p>
                    </div>

                    <div>
                      <p className="text-[#737782]">Property Status</p>

                      <p className="mt-1 font-semibold text-[#00366c]">
                        {statusLabel(property.status)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[#737782]">Rating</p>

                      <p className="mt-1 font-semibold text-[#00366c]">
                        {property.avg_rating ?? 0}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {selectedDocument && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] px-5 py-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#00366c]">
                  Proof of Work Detail
                </p>

                <p className="mt-1 truncate text-xs text-[#737782]">
                  {selectedDocument.document_name}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close proof detail"
                onClick={() => setSelectedDocument(null)}
                className="rounded-full p-2 text-[#424751] transition hover:bg-[#e6e8eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <p className="text-xs text-[#737782]">Document Type</p>

                <p className="mt-1 text-sm font-semibold text-[#00366c]">
                  {statusLabel(selectedDocument.document_type)}
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <p className="text-xs text-[#737782]">Verification</p>

                <p className="mt-1 text-sm font-semibold text-[#00366c]">
                  {selectedDocument.is_verified
                    ? "Verified"
                    : "Verification pending"}
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <p className="text-xs text-[#737782]">Created</p>

                <p className="mt-1 text-sm font-semibold text-[#00366c]">
                  {formatDateTime(selectedDocument.created_at)}
                </p>
              </div>

              <button
                type="button"
                onClick={downloadProof}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                <Download className="h-4 w-4" />
                Open Document
              </button>
            </div>
          </div>
        </div>
      )}

      {showToast && (
        <div
          className="fixed right-4 top-20 z-[150] w-[calc(100%-2rem)] max-w-sm rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-2xl sm:right-6"
          role="status"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10">
              <Check
                className="h-5 w-5 text-[#00366c]"
                strokeWidth={2.5}
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#00366c]">
                Success
              </p>

              <p className="mt-1 text-xs leading-5 text-[#424751]">
                {toastMessage}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowToast(false)}
              aria-label="Close notification"
              className="rounded-full p-1 text-[#424751] transition hover:bg-[#e6e8eb]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
