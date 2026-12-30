import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  FileText,
  Home,
  Menu,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  User,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

interface Property {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: number | string;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  images?: string[] | string;
  availability_status?: string;
  status?: string;
  is_verified?: boolean;
}

interface Investment {
  id?: string;
  shares?: number | string;
  amount?: number | string;
  status?: string;
  returns?: number | string;
  maturity_date?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    price_per_share?: number | string;
  };
}

interface InvestmentDetails {
  id?: string;
  property_title?: string;
  total_shares?: number | string;
  price_per_share?: number | string;
  purchased_shares?: number | string;
  available_shares?: number | string;
  total_investors?: number | string;
  percentage_sold?: number | string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
  };
}

interface Notification {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface Favorite {
  id?: string;
  property_id?: string;
  property?: {
    id?: string;
  };
}

interface Profile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string;
  profile_image?: string;
  profile_picture?: string;
}

interface WalletData {
  balance?: number | string;
  currency?: string;
  is_active?: boolean;
}

interface TransactionStats {
  total_transactions?: number | string;
  completed?: number | string;
  pending?: number | string;
  in_escrow?: number | string;
  disputed?: number | string;
  refunded?: number | string;
  total_amount_spent?: number | string;
}

interface DashboardSummary {
  total_investments?: number | string;
  active_investments?: number | string;
  matured_investments?: number | string;
  total_invested?: number | string;
  total_returns?: number | string;
}

interface DashboardData {
  summary?: DashboardSummary;
  recent_investments?: Investment[];
}

interface ChatMessage {
  role: "user" | "ai";
  text: string;
}

interface SpeechRecognitionLike {
  start: () => void;
  stop: () => void;
  onresult?: (event: SpeechRecognitionEventLike) => void;
  onerror?: () => void;
  onend?: () => void;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<{
    [index: number]: {
      transcript?: string;
    };
  }>;
}

interface InsightCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  value?: string;
  action: string;
  onClick: () => void;
  valueClassName?: string;
}

const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const AI_MIN_INTERVAL = 2000;

const InsightCard = ({
  icon,
  title,
  description,
  value,
  action,
  onClick,
  valueClassName = "text-[#00366c]",
}: InsightCardProps) => (
  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-black text-[#00366c]">{title}</h3>

          {value && (
            <span className={`text-sm font-black ${valueClassName}`}>
              {value}
            </span>
          )}
        </div>

        <p className="mt-2 text-xs leading-5 text-slate-500">
          {description}
        </p>

        <button
          type="button"
          onClick={onClick}
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#00366c] hover:underline"
        >
          {action}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </div>
);

const DistributionBar = ({
  label,
  percentage,
}: {
  label: string;
  percentage: number;
}) => (
  <div className="mb-4">
    <div className="mb-2 flex items-center justify-between text-xs">
      <span className="font-semibold text-slate-600">{label}</span>
      <span className="font-bold text-[#00366c]">{percentage}%</span>
    </div>

    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
      <div
        className="h-full rounded-full bg-[#00366c]"
        style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
      />
    </div>
  </div>
);

const unwrap = <T,>(value: unknown): T | undefined => {
  let current: unknown = value;

  for (let i = 0; i < 8; i += 1) {
    if (
      current &&
      typeof current === "object" &&
      "data" in current &&
      (current as { data?: unknown }).data !== undefined
    ) {
      current = (current as { data: unknown }).data;
      continue;
    }

    break;
  }

  return current as T | undefined;
};

const extractArray = <T,>(value: unknown): T[] => {
  if (Array.isArray(value)) {
    return value as T[];
  }

  const unwrapped = unwrap<unknown>(value);

  if (Array.isArray(unwrapped)) {
    return unwrapped as T[];
  }

  if (
    unwrapped &&
    typeof unwrapped === "object" &&
    "data" in unwrapped
  ) {
    const nestedData = (unwrapped as { data?: unknown }).data;

    if (Array.isArray(nestedData)) {
      return nestedData as T[];
    }
  }

  return [];
};

const formatNumber = (value?: number | string) => {
  const number = Number(value ?? 0);

  return new Intl.NumberFormat("en-NG").format(
    Number.isFinite(number) ? number : 0,
  );
};

const formatCurrency = (
  value?: number | string,
  currency = "NGN",
) => {
  const number = Number(value ?? 0);

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: currency || "NGN",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(number) ? number : 0);
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getInitials = (profile?: Profile | null) => {
  const first = profile?.first_name?.charAt(0) || "";
  const last = profile?.last_name?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "DH";
};

const getImage = (property: Property) => {
  if (Array.isArray(property.images)) {
    return property.images[0] || "";
  }

  if (typeof property.images === "string") {
    return property.images;
  }

  return "";
};

const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (
    error &&
    typeof error === "object" &&
    "response" in error
  ) {
    const response = (
      error as {
        response?: {
          data?: {
            message?: string;
            error?: string;
          };
        };
      }
    ).response;

    return (
      response?.data?.message ||
      response?.data?.error ||
      fallback
    );
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

export default function AIPortfolioAdvisor() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeInsight, setActiveInsight] = useState("");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [investments, setInvestments] = useState<Investment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [myProperties, setMyProperties] = useState<Property[]>([]);
  const [approvedProperties, setApprovedProperties] =
    useState<Property[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [, setFavorites] = useState<Favorite[]>([]);
  const [favoriteState, setFavoriteState] =
    useState<Record<string, boolean>>({});

  const [selectedInvestment, setSelectedInvestment] =
    useState<InvestmentDetails | null>(null);

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [message, setMessage] = useState("");
  const [selectedFile, setSelectedFile] =
    useState<File | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "ai",
      text:
        "Hello. I am your DomyHeritage Portfolio Advisor. " +
        "I can help you review investments, transactions, " +
        "properties, returns, wallet information, and " +
        "DomyHeritage property opportunities.",
    },
  ]);

  const [isListening, setIsListening] = useState(false);
  const [isSendingMessage, setIsSendingMessage] =
    useState(false);
  const [isUploadingFile, setIsUploadingFile] =
    useState(false);

  const [showNotifications, setShowNotifications] =
    useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const recognitionRef =
    useRef<SpeechRecognitionLike | null>(null);

  const lastAiRequestAtRef = useRef(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      api<unknown>("/dashboard/investor"),
      api<unknown>("/investment/my-investments"),
      api<unknown>("/transaction/my-history"),
      api<unknown>("/transaction/stats/my-stat"),
      api<unknown>("/user/fetch-user"),
      api<unknown>("/user/my-wallet"),
      api<unknown>("/user/my-properties"),
      api<unknown>("/property/fetch-approve-property"),
      api<unknown>("/property/fetch-property"),
      api<unknown>("/user/my-favorites"),
      api<unknown>("/notification/my-notifications"),
    ]);

    const valueAt = (index: number) => {
      const result = results[index];

      if (result?.status === "fulfilled") {
        return result.value;
      }

      return undefined;
    };

    try {
      const dashboardResponse = valueAt(0);
      const dashboardData =
        unwrap<DashboardData>(dashboardResponse);

      if (dashboardData) {
        setDashboard(dashboardData);
      }

      const investmentResponse = valueAt(1);

      setInvestments(
        extractArray<Investment>(investmentResponse),
      );

      const transactionResponse = valueAt(2);

      setTransactions(
        extractArray<Transaction>(transactionResponse),
      );

      const statsResponse = valueAt(3);

      setTransactionStats(
        unwrap<TransactionStats>(statsResponse) || null,
      );

      const profileResponse = valueAt(4);

      setProfile(
        unwrap<Profile>(profileResponse) || null,
      );

      const walletResponse = valueAt(5);

      setWallet(
        unwrap<WalletData>(walletResponse) || null,
      );

      const myPropertiesResponse = valueAt(6);

      setMyProperties(
        extractArray<Property>(myPropertiesResponse),
      );

      const approvedResponse = valueAt(7);

      setApprovedProperties(
        extractArray<Property>(approvedResponse),
      );

      const propertiesResponse = valueAt(8);

      setProperties(
        extractArray<Property>(propertiesResponse),
      );

      const favoriteResponse = valueAt(9);

      const favoriteList =
        extractArray<Favorite>(favoriteResponse);

      setFavorites(favoriteList);

      const states: Record<string, boolean> = {};

      favoriteList.forEach((favorite) => {
        const id =
          favorite.property_id ||
          favorite.property?.id;

        if (id) {
          states[id] = true;
        }
      });

      setFavoriteState(states);

      const notificationResponse = valueAt(10);

      setNotifications(
        extractArray<Notification>(
          notificationResponse,
        ),
      );

      const anyFailure = results.some(
        (result) => result.status === "rejected",
      );

      if (anyFailure) {
        setActiveInsight(
          "Some portfolio information could not be loaded. Available data is still displayed.",
        );
      }
    } catch {
      setError(
        "Unable to prepare your portfolio information.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  const firstName =
    profile?.first_name || "Heritage Member";

  const displayName =
    [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .join(" ") || "Heritage Member";

  const summary = dashboard?.summary;

  const totalInvested =
    Number(summary?.total_invested) ||
    investments.reduce(
      (total, investment) =>
        total + Number(investment.amount || 0),
      0,
    );

  const totalReturns =
    Number(summary?.total_returns) ||
    investments.reduce(
      (total, investment) =>
        total + Number(investment.returns || 0),
      0,
    );

  const returnPercentage =
    totalInvested > 0
      ? (totalReturns / totalInvested) * 100
      : 0;

  const portfolioHealth = Math.min(
    100,
    Math.max(
      60,
      Math.round(
        75 +
          Math.min(investments.length * 4, 15) +
          (returnPercentage > 0 ? 5 : 0),
      ),
    ),
  );

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const recommendedProperties = useMemo(() => {
    const source =
      approvedProperties.length > 0
        ? approvedProperties
        : properties;

    return source
      .filter(
        (property) =>
          property.property_category === "invest" ||
          property.property_type ||
          approvedProperties.length > 0,
      )
      .slice(0, 4);
  }, [approvedProperties, properties]);

  const investmentDistribution = useMemo(() => {
    const grouped = new Map<string, number>();

    investments.forEach((investment) => {
      const city =
        investment.property?.city || "Other";

      const amount = Number(investment.amount || 0);

      grouped.set(
        city,
        (grouped.get(city) || 0) + amount,
      );
    });

    const total = [...grouped.values()].reduce(
      (sum, value) => sum + value,
      0,
    );

    if (!total) return [];

    return [...grouped.entries()]
      .map(([city, amount]) => ({
        city,
        percentage: Math.round(
          (amount / total) * 100,
        ),
      }))
      .sort(
        (a, b) => b.percentage - a.percentage,
      )
      .slice(0, 5);
  }, [investments]);

  const openProperty = async (
    propertyId?: string,
  ) => {
    if (!propertyId) {
      navigate("/property-marketplace");
      return;
    }

    try {
      const response = await api<unknown>(
        `/property/${propertyId}`,
      );

      const property =
        unwrap<Property>(response);

      navigate(`/property/${propertyId}`, {
        state: { property },
      });
    } catch {
      navigate(`/property/${propertyId}`);
    }
  };

  const loadInvestmentDetails = async (
    propertyId?: string,
  ) => {
    if (!propertyId) return;

    try {
      const response = await api<unknown>(
        `/investment/property/${propertyId}`,
      );

      setSelectedInvestment(
        unwrap<InvestmentDetails>(response) || null,
      );

      setActiveInsight(
        "Investment details loaded successfully.",
      );
    } catch {
      setActiveInsight(
        "Unable to load investment details right now.",
      );
    }
  };

  const loadTransactionDetails = async (
    transactionId: string,
  ) => {
    try {
      const response = await api<unknown>(
        `/transaction/${transactionId}`,
      );

      setSelectedTransaction(
        unwrap<Transaction>(response) || null,
      );
    } catch {
      setActiveInsight(
        "Unable to load transaction details right now.",
      );
    }
  };

  const toggleFavorite = async (
    propertyId: string,
  ) => {
    const nextValue =
      !favoriteState[propertyId];

    setFavoriteState((current) => ({
      ...current,
      [propertyId]: nextValue,
    }));

    try {
      await api("/favorite/add", {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          is_favorite: nextValue,
        }),
      });

      setFavorites((current) => {
        if (nextValue) {
          const exists = current.some(
            (favorite) =>
              favorite.property_id === propertyId ||
              favorite.property?.id === propertyId,
          );

          if (exists) return current;

          return [
            ...current,
            {
              property_id: propertyId,
            },
          ];
        }

        return current.filter(
          (favorite) =>
            favorite.property_id !== propertyId &&
            favorite.property?.id !== propertyId,
        );
      });

      setActiveInsight(
        nextValue
          ? "Property added to your favorites."
          : "Property removed from your favorites.",
      );
    } catch {
      setFavoriteState((current) => ({
        ...current,
        [propertyId]: !nextValue,
      }));

      setActiveInsight(
        "Unable to update favorites right now.",
      );
    }
  };

  const markNotificationRead = async (
    id: string,
  ) => {
    try {
      await api(`/notification/${id}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch {
      setActiveInsight(
        "Unable to update the notification right now.",
      );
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

      setActiveInsight(
        "All notifications marked as read.",
      );
    } catch {
      setActiveInsight(
        "Unable to mark all notifications as read.",
      );
    }
  };

  const downloadBriefing = () => {
    const briefing = [
      "DOMYHERITAGE PORTFOLIO BRIEFING",
      "================================",
      "",
      `Investor: ${displayName}`,
      `Generated: ${new Date().toLocaleString("en-NG")}`,
      "",
      "PORTFOLIO SUMMARY",
      `Total investments: ${
        summary?.total_investments ||
        investments.length
      }`,
      `Active investments: ${
        summary?.active_investments || 0
      }`,
      `Matured investments: ${
        summary?.matured_investments || 0
      }`,
      `Total invested: ${formatCurrency(totalInvested)}`,
      `Total returns: ${formatCurrency(totalReturns)}`,
      `Return ratio: ${returnPercentage.toFixed(2)}%`,
      `Portfolio health: ${portfolioHealth}/100`,
      "",
      "RECENT INVESTMENTS",
      ...investments.map(
        (investment, index) =>
          `${index + 1}. ${
            investment.property?.property_title ||
            "Investment"
          } | ${
            investment.status || "unknown"
          } | ${formatCurrency(investment.amount)}`,
      ),
      "",
      "TRANSACTION ACTIVITY",
      `Total transactions: ${
        transactionStats?.total_transactions || 0
      }`,
      `Completed: ${
        transactionStats?.completed || 0
      }`,
      `Pending: ${
        transactionStats?.pending || 0
      }`,
      `In escrow: ${
        transactionStats?.in_escrow || 0
      }`,
      "",
      "WALLET",
      `Balance: ${formatCurrency(
        wallet?.balance,
        wallet?.currency || "NGN",
      )}`,
    ].join("\n");

    const blob = new Blob([briefing], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      "domyheritage-portfolio-briefing.txt";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);

    setActiveInsight(
      "Your portfolio briefing has been downloaded.",
    );
  };

  const uploadAttachment = async (
    file: File,
  ) => {
    if (file.size > MAX_UPLOAD_SIZE) {
      throw new Error(
        "File is larger than the 5 MB upload limit.",
      );
    }

    const isImage = file.type.startsWith("image/");
    const isPdf =
      file.type === "application/pdf";

    if (!isImage && !isPdf) {
      throw new Error(
        "Only image files and PDF files can be uploaded.",
      );
    }

    const formData = new FormData();
    formData.append("file", file);

    setIsUploadingFile(true);

    try {
      await api<unknown>("/upload", {
        method: "POST",
        body: formData,
      });

      setActiveInsight(
        `${file.name} uploaded successfully.`,
      );
    } finally {
      setIsUploadingFile(false);
    }
  };

  const submitMessage = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const trimmed = message.trim();

    if (!trimmed && !selectedFile) {
      return;
    }

    if (isSendingMessage || isUploadingFile) {
      return;
    }

    if (selectedFile) {
      try {
        await uploadAttachment(selectedFile);
      } catch (uploadError) {
        setActiveInsight(
          getApiErrorMessage(
            uploadError,
            "Unable to upload the selected file.",
          ),
        );
        return;
      }
    }

    if (!trimmed) {
      setChatMessages((current) => [
        ...current,
        {
          role: "user",
          text: `Uploaded file: ${selectedFile?.name || "file"}`,
        },
        {
          role: "ai",
          text:
            "Your file was uploaded successfully. " +
            "The DomyHeritage AI Assistant currently accepts " +
            "text prompts for portfolio and property questions. " +
            "Please enter your question so I can assist you.",
        },
      ]);

      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      return;
    }

    const now = Date.now();
    const elapsed =
      now - lastAiRequestAtRef.current;

    if (elapsed < AI_MIN_INTERVAL) {
      const seconds = Math.ceil(
        (AI_MIN_INTERVAL - elapsed) / 1000,
      );

      setActiveInsight(
        `Please wait ${seconds} second${
          seconds === 1 ? "" : "s"
        } before sending another AI request.`,
      );

      return;
    }

    lastAiRequestAtRef.current = now;

    const userText = selectedFile
      ? `${trimmed} (Attachment uploaded: ${selectedFile.name})`
      : trimmed;

    setChatMessages((current) => [
      ...current,
      {
        role: "user",
        text: userText,
      },
    ]);

    setMessage("");
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setIsSendingMessage(true);

    try {
      const response = await api<unknown>(
        "/ai/assistant",
        {
          method: "POST",
          body: JSON.stringify({
            prompt: trimmed,
          }),
        },
      );

      const aiData = unwrap<{
        response?: string;
      }>(response);

      const aiResponse =
        aiData?.response?.trim() ||
        "I received your request, but the AI assistant did not return a response.";

      setChatMessages((current) => [
        ...current,
        {
          role: "ai",
          text: aiResponse,
        },
      ]);
    } catch (requestError) {
      setChatMessages((current) => [
        ...current,
        {
          role: "ai",
          text:
            getApiErrorMessage(
              requestError,
              "I could not reach the DomyHeritage AI Assistant right now. Please try again shortly.",
            ),
        },
      ]);

      setActiveInsight(
        "The AI Assistant request could not be completed.",
      );
    } finally {
      setIsSendingMessage(false);
    }
  };

  const startVoiceInput = () => {
    const browserWindow = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };

    const SpeechRecognition =
      browserWindow.SpeechRecognition ||
      browserWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setActiveInsight(
        "Voice input is not supported by this browser.",
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.onresult = (event) => {
      const transcript =
        event?.results?.[0]?.[0]?.transcript || "";

      setMessage((current) =>
        `${current}${current ? " " : ""}${transcript}`.trim(),
      );
    };

    recognition.onerror = () => {
      setIsListening(false);
      setActiveInsight(
        "Voice input could not be started.",
      );
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > MAX_UPLOAD_SIZE) {
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setActiveInsight(
        "The selected file is larger than the 5 MB upload limit.",
      );
      return;
    }

    const isImage = file.type.startsWith("image/");
    const isPdf =
      file.type === "application/pdf";

    if (!isImage && !isPdf) {
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setActiveInsight(
        "Only image files and PDF files can be uploaded.",
      );
      return;
    }

    setSelectedFile(file);

    setActiveInsight(
      `Attached ${file.name}. It will be uploaded when you send your message.`,
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc]">
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-lg">
              <Sparkles className="h-7 w-7 animate-pulse" />
            </div>

            <h2 className="text-xl font-bold text-[#00366c]">
              Preparing for DomyHeritage
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Loading your portfolio advisor...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-800">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:px-6">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <Building2 className="h-5 w-5" />
            </div>

            <div className="hidden text-left sm:block">
              <p className="text-base font-black text-[#00366c]">
                DomyHeritage
              </p>

              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                AI Portfolio Advisor
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() =>
                  setShowNotifications(
                    (current) => !current,
                  )
                }
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <Bell className="h-5 w-5" />

                {unreadNotifications > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadNotifications > 9
                      ? "9+"
                      : unreadNotifications}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 p-4">
                    <div>
                      <h3 className="font-bold text-[#00366c]">
                        Notifications
                      </h3>

                      <p className="text-xs text-slate-400">
                        {unreadNotifications} unread
                      </p>
                    </div>

                    {unreadNotifications > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          void markAllNotificationsRead()
                        }
                        className="text-xs font-bold text-[#00366c] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-500">
                        No notifications.
                      </div>
                    ) : (
                      notifications
                        .slice(0, 10)
                        .map((notification) => (
                          <button
                            type="button"
                            key={notification.id}
                            onClick={() => {
                              if (!notification.is_read) {
                                void markNotificationRead(
                                  notification.id,
                                );
                              }
                            }}
                            className={`w-full border-b border-slate-100 p-4 text-left hover:bg-slate-50 ${
                              !notification.is_read
                                ? "bg-blue-50/50"
                                : ""
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                                <Bell className="h-4 w-4" />
                              </div>

                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-800">
                                  {notification.title ||
                                    "Notification"}
                                </p>

                                <p className="mt-1 text-xs leading-5 text-slate-500">
                                  {notification.message ||
                                    "You have a new notification."}
                                </p>

                                <p className="mt-2 text-[10px] text-slate-400">
                                  {formatDate(
                                    notification.created_at,
                                  )}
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

            <button
              type="button"
              onClick={() =>
                setShowMenu((current) => !current)
              }
              aria-label="Menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            >
              {showMenu ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-[#00366c] text-sm font-bold text-white"
            >
              {profile?.avatar ||
              profile?.profile_image ||
              profile?.profile_picture ? (
                <img
                  src={
                    profile.avatar ||
                    profile.profile_image ||
                    profile.profile_picture ||
                    ""
                  }
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </button>
          </div>
        </div>

        {showMenu && (
          <div className="border-t border-slate-100 bg-white">
            <div className="mx-auto flex max-w-[1280px] flex-wrap gap-2 px-4 py-3 md:px-6">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Dashboard
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate("/property-marketplace")
                }
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Marketplace
              </button>

              <button
                type="button"
                onClick={() => navigate("/wallet")}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Wallet
              </button>

              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Profile
              </button>

              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Settings
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 pb-28 md:px-6 md:py-8">
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

            <div className="flex-1">
              <p className="text-sm font-semibold text-red-700">
                {error}
              </p>

              <button
                type="button"
                onClick={() => void loadData()}
                className="mt-2 text-sm font-bold text-red-700 underline"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {activeInsight && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[#00366c]/15 bg-[#00366c]/5 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00366c]">
              <CheckCircle2 className="h-4 w-4" />
              {activeInsight}
            </div>

            <button
              type="button"
              onClick={() => setActiveInsight("")}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <section className="mb-8">
          <h1 className="text-2xl font-black tracking-tight text-[#00366c] md:text-3xl">
            Good morning, {firstName}.
          </h1>

          <p className="mt-2 flex items-center gap-2 text-sm text-slate-500 md:text-base">
            <Star className="h-4 w-4 fill-[#D4A017] text-[#D4A017]" />
            Your portfolio currently contains{" "}
            <span className="font-bold text-[#00366c]">
              {summary?.total_investments ||
                investments.length ||
                0}{" "}
              investment(s)
            </span>
            .
          </p>
        </section>

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-[#00366c] p-5 text-white shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm font-medium text-white/70">
                Total Invested
              </p>
              <Wallet className="h-5 w-5 text-white/70" />
            </div>

            <p className="text-2xl font-black">
              {formatCurrency(totalInvested)}
            </p>

            <p className="mt-2 text-xs text-white/60">
              {summary?.active_investments || 0} active investments
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Recorded Returns
              </p>
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>

            <p className="text-2xl font-black text-green-600">
              {formatCurrency(totalReturns)}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {returnPercentage.toFixed(2)}% of invested capital
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Portfolio Health
              </p>
              <ShieldCheck className="h-5 w-5 text-[#00366c]" />
            </div>

            <p className="text-2xl font-black text-[#00366c]">
              {portfolioHealth}/100
            </p>

            <p className="mt-2 text-xs text-green-600">
              Diversification active
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Wallet Balance
              </p>
              <Wallet className="h-5 w-5 text-[#00366c]" />
            </div>

            <p className="text-2xl font-black text-[#00366c]">
              {formatCurrency(
                wallet?.balance,
                wallet?.currency || "NGN",
              )}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {wallet?.is_active
                ? "Wallet active"
                : "Wallet status unavailable"}
            </p>
          </div>
        </section>

        <section className="mb-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-[#00366c]">
                    Heritage AI Advisor
                  </h2>

                  <p className="mt-1 text-xs text-slate-400">
                    Powered by the DomyHeritage AI Assistant and
                    grounded in available account/property data
                  </p>
                </div>

                <span className="flex items-center gap-2 text-xs font-semibold text-green-600">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
                  AI Online
                </span>
              </div>
            </div>

            <div className="flex h-[430px] flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {chatMessages.map((chat, index) => (
                  <div
                    key={`${chat.role}-${index}`}
                    className={`flex gap-3 ${
                      chat.role === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    {chat.role === "ai" && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white">
                        <Sparkles className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                        chat.role === "user"
                          ? "rounded-br-sm bg-[#00366c] text-white"
                          : "rounded-bl-sm bg-slate-100 text-slate-700"
                      }`}
                    >
                      {chat.text}
                    </div>
                  </div>
                ))}

                {isSendingMessage && (
                  <div className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white">
                      <Sparkles className="h-4 w-4 animate-pulse" />
                    </div>

                    <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-sm text-slate-500">
                      DomyHeritage AI is thinking...
                    </div>
                  </div>
                )}

                {selectedFile && (
                  <div className="ml-auto flex max-w-[85%] items-center gap-2 rounded-xl border border-[#00366c]/10 bg-[#00366c]/5 px-3 py-2 text-xs font-semibold text-[#00366c]">
                    <FileText className="h-4 w-4" />
                    <span className="truncate">
                      {selectedFile.name}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);

                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                      className="ml-auto rounded-md p-1 hover:bg-white"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <form
                onSubmit={submitMessage}
                className="border-t border-slate-100 p-4"
              >
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 focus-within:border-[#00366c]">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,application/pdf"
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    disabled={
                      isSendingMessage ||
                      isUploadingFile
                    }
                    aria-label="Attach file"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#00366c] disabled:opacity-50"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  <input
                    value={message}
                    onChange={(event) =>
                      setMessage(event.target.value)
                    }
                    disabled={
                      isSendingMessage ||
                      isUploadingFile
                    }
                    placeholder="Ask about your portfolio or DomyHeritage properties..."
                    className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-slate-400 disabled:opacity-50"
                  />

                  <button
                    type="button"
                    onClick={startVoiceInput}
                    disabled={
                      isSendingMessage ||
                      isUploadingFile
                    }
                    aria-label="Voice input"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isListening
                        ? "bg-red-50 text-red-600"
                        : "text-slate-500 hover:bg-white hover:text-[#00366c]"
                    } disabled:opacity-50`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>

                  <button
                    type="submit"
                    disabled={
                      isSendingMessage ||
                      isUploadingFile ||
                      (!message.trim() && !selectedFile)
                    }
                    aria-label="Send"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00366c] text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingMessage ||
                    isUploadingFile ? (
                      <Sparkles className="h-4 w-4 animate-pulse" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <p className="mt-2 px-1 text-[10px] text-slate-400">
                  Images/PDFs up to 5 MB are uploaded through
                  DomyHeritage. AI prompts are sent through
                  the DomyHeritage AI Assistant.
                </p>
              </form>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#00366c]">
                  Portfolio Insights
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Based on your current account data
                </p>
              </div>

              <BarChart3 className="h-5 w-5 text-[#00366c]" />
            </div>

            <div className="space-y-4">
              <InsightCard
                icon={<TrendingUp className="h-5 w-5" />}
                title="Yield Optimization"
                description={`Recorded returns are ${formatCurrency(
                  totalReturns,
                )} against ${formatCurrency(
                  totalInvested,
                )} invested capital.`}
                value={`${returnPercentage.toFixed(1)}%`}
                valueClassName="text-green-600"
                action="View investments"
                onClick={() =>
                  navigate("/investment")
                }
              />

              <InsightCard
                icon={<ShieldCheck className="h-5 w-5" />}
                title="Portfolio Health"
                description="Your portfolio health score is calculated from the investment activity currently available."
                value={`${portfolioHealth}/100`}
                action="Review portfolio"
                onClick={() =>
                  navigate("/dashboard")
                }
              />

              <InsightCard
                icon={<Building2 className="h-5 w-5" />}
                title="Property Opportunities"
                description={`${approvedProperties.length} approved property opportunities are currently available.`}
                value={String(
                  approvedProperties.length,
                )}
                action="Explore properties"
                onClick={() =>
                  navigate("/property-marketplace")
                }
              />
            </div>

            <button
              type="button"
              onClick={downloadBriefing}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c]/5"
            >
              <FileText className="h-4 w-4" />
              Download Portfolio Briefing
            </button>
          </div>
        </section>

        <section className="mb-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#00366c]">
                  Investment Distribution
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Distribution by investment property city
                </p>
              </div>

              <BarChart3 className="h-5 w-5 text-[#00366c]" />
            </div>

            {investmentDistribution.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                No investment distribution data available yet.
              </div>
            ) : (
              investmentDistribution.map((item) => (
                <DistributionBar
                  key={item.city}
                  label={item.city}
                  percentage={item.percentage}
                />
              ))
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#00366c]">
                  Investment Portfolio
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Your latest investments
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate("/investment")
                }
                className="text-sm font-bold text-[#00366c] hover:underline"
              >
                View all
              </button>
            </div>

            <div className="space-y-3">
              {investments.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                  No investments found.
                </div>
              ) : (
                investments
                  .slice(0, 5)
                  .map((investment, index) => (
                    <div
                      key={
                        investment.id ||
                        investment.property?.id ||
                        index
                      }
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#00366c]">
                          {investment.property
                            ?.property_title ||
                            "Investment"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {investment.property?.city ||
                            "Property"}{" "}
                          ·{" "}
                          {investment.status ||
                            "unknown"}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-black text-slate-700">
                          {formatCurrency(
                            investment.amount,
                          )}
                        </p>

                        {investment.property?.id && (
                          <button
                            type="button"
                            onClick={() =>
                              void loadInvestmentDetails(
                                investment.property?.id,
                              )
                            }
                            className="mt-1 text-xs font-bold text-[#00366c] hover:underline"
                          >
                            Details
                          </button>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </section>

        {selectedInvestment && (
          <section className="mb-8 rounded-2xl border border-[#00366c]/15 bg-[#00366c]/5 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]/60">
                  Investment Details
                </p>

                <h2 className="mt-1 text-xl font-black text-[#00366c]">
                  {selectedInvestment.property_title ||
                    "Property Investment"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedInvestment(null)
                }
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-white p-4">
                <p className="text-xs text-slate-400">
                  Total Shares
                </p>

                <p className="mt-1 text-lg font-black text-[#00366c]">
                  {formatNumber(
                    selectedInvestment.total_shares,
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-white p-4">
                <p className="text-xs text-slate-400">
                  Purchased
                </p>

                <p className="mt-1 text-lg font-black text-[#00366c]">
                  {formatNumber(
                    selectedInvestment.purchased_shares,
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-white p-4">
                <p className="text-xs text-slate-400">
                  Available
                </p>

                <p className="mt-1 text-lg font-black text-[#00366c]">
                  {formatNumber(
                    selectedInvestment.available_shares,
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-white p-4">
                <p className="text-xs text-slate-400">
                  Sold
                </p>

                <p className="mt-1 text-lg font-black text-[#00366c]">
                  {Number(
                    selectedInvestment.percentage_sold || 0,
                  ).toFixed(2)}
                  %
                </p>
              </div>
            </div>
          </section>
        )}

        <section className="mb-8">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-[#00366c]">
                Curated Investment Opportunities
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Approved investment properties available from the
                marketplace.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/property-marketplace")
              }
              className="hidden items-center gap-1 text-sm font-bold text-[#00366c] hover:underline sm:flex"
            >
              Explore marketplace
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {recommendedProperties.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No investment properties are currently available.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommendedProperties.map(
                (property, index) => {
                  const propertyId =
                    property.id || "";
                  const image = getImage(property);

                  return (
                    <article
                      key={
                        propertyId ||
                        `${property.property_title}-${index}`
                      }
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div className="relative h-40 bg-slate-100">
                        {image ? (
                          <img
                            src={image}
                            alt={
                              property.property_title ||
                              "Property"
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-300">
                            <Building2 className="h-10 w-10" />
                          </div>
                        )}

                        {propertyId && (
                          <button
                            type="button"
                            aria-label={
                              favoriteState[propertyId]
                                ? "Remove property from favorites"
                                : "Add property to favorites"
                            }
                            onClick={() =>
                              void toggleFavorite(
                                propertyId,
                              )
                            }
                            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                favoriteState[
                                  propertyId
                                ]
                                  ? "fill-[#D4A017] text-[#D4A017]"
                                  : "text-slate-500"
                              }`}
                            />
                          </button>
                        )}

                        {property.is_verified && (
                          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-green-700 shadow-sm">
                            <ShieldCheck className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                      </div>

                      <div className="p-4">
                        <p className="truncate text-sm font-black text-[#00366c]">
                          {property.property_title ||
                            "Investment Property"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {property.city ||
                            "Location"}
                          {property.state
                            ? `, ${property.state}`
                            : ""}
                        </p>

                        <div className="mt-4 flex items-center justify-between gap-2">
                          <p className="text-sm font-black text-slate-700">
                            {formatCurrency(
                              property.price,
                              property.currency ||
                                "NGN",
                            )}
                          </p>

                          <button
                            type="button"
                            onClick={() =>
                              void openProperty(
                                propertyId,
                              )
                            }
                            className="rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white hover:bg-[#0b4d91]"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="text-xl font-black text-[#00366c]">
                Recent High-Value Transactions
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your latest transaction activity.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/transactions")
              }
              className="text-sm font-bold text-[#00366c] hover:underline"
            >
              View ledger
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-4 font-bold">
                    Asset / Transaction
                  </th>
                  <th className="px-5 py-4 font-bold">
                    Value
                  </th>
                  <th className="px-5 py-4 font-bold">
                    Status
                  </th>
                  <th className="px-5 py-4 font-bold">
                    Date
                  </th>
                  <th className="px-5 py-4 font-bold">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-sm text-slate-500"
                    >
                      No transactions found.
                    </td>
                  </tr>
                ) : (
                  transactions
                    .slice(0, 10)
                    .map((transaction) => (
                      <tr
                        key={transaction.id}
                        className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-bold text-[#00366c]">
                            {transaction.property
                              ?.property_title ||
                              "Property Transaction"}
                          </p>

                          <p className="mt-1 font-mono text-[11px] text-slate-400">
                            {transaction.reference ||
                              transaction.id}
                          </p>
                        </td>

                        <td className="px-5 py-4 font-bold text-slate-700">
                          {formatCurrency(
                            transaction.amount,
                            transaction.currency ||
                              "NGN",
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold capitalize text-blue-700">
                            {transaction.status?.replace(
                              /_/g,
                              " ",
                            ) || "unknown"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-500">
                          {formatDate(
                            transaction.created_at,
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() =>
                              void loadTransactionDetails(
                                transaction.id,
                              )
                            }
                            className="text-sm font-bold text-[#00366c] hover:underline"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {selectedTransaction && (
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Transaction Details
                </p>

                <h2 className="mt-1 text-xl font-black text-[#00366c]">
                  {selectedTransaction.property
                    ?.property_title ||
                    "Transaction"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedTransaction(null)
                }
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">
                  Reference
                </p>

                <p className="mt-1 break-all text-sm font-bold text-[#00366c]">
                  {selectedTransaction.reference ||
                    selectedTransaction.id}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">
                  Amount
                </p>

                <p className="mt-1 text-lg font-black text-[#00366c]">
                  {formatCurrency(
                    selectedTransaction.amount,
                    selectedTransaction.currency ||
                      "NGN",
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">
                  Status
                </p>

                <p className="mt-1 text-sm font-black capitalize text-[#00366c]">
                  {selectedTransaction.status?.replace(
                    /_/g,
                    " ",
                  ) || "unknown"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">
                  Date
                </p>

                <p className="mt-1 text-sm font-black text-[#00366c]">
                  {formatDate(
                    selectedTransaction.created_at,
                  )}
                </p>
              </div>
            </div>
          </section>
        )}

        <section className="mb-8 grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <BarChart3 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Total Transactions
                </p>

                <p className="text-xl font-black text-[#00366c]">
                  {formatNumber(
                    transactionStats?.total_transactions,
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Completed
                </p>

                <p className="text-xl font-black text-[#00366c]">
                  {formatNumber(
                    transactionStats?.completed,
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  In Escrow
                </p>

                <p className="text-xl font-black text-[#00366c]">
                  {formatNumber(
                    transactionStats?.in_escrow,
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-[#00366c]">
                Account Overview
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Your current DomyHeritage profile information.
              </p>
            </div>

            <User className="h-5 w-5 text-[#00366c]" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-slate-400">
                Name
              </p>

              <p className="mt-1 text-sm font-bold text-slate-700">
                {displayName}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Email
              </p>

              <p className="mt-1 truncate text-sm font-bold text-slate-700">
                {profile?.email || "—"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Role
              </p>

              <p className="mt-1 text-sm font-bold capitalize text-slate-700">
                {profile?.role || "—"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Properties Listed
              </p>

              <p className="mt-1 text-sm font-bold text-slate-700">
                {formatNumber(myProperties.length)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
          >
            View Profile
            <ChevronRight className="h-4 w-4" />
          </button>
        </section>

        <section className="rounded-2xl bg-[#00366c] p-6 text-white shadow-lg md:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-white/70">
                <Sparkles className="h-4 w-4" />
                Heritage Portfolio Intelligence
              </p>

              <h2 className="max-w-2xl text-2xl font-black md:text-3xl">
                Continue building your real estate portfolio.
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
                Explore approved investment properties, review
                your portfolio, and monitor your transaction activity
                from one place.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/property-marketplace")
              }
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-black text-[#00366c] hover:bg-slate-100"
            >
              Explore Properties
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-2 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex flex-col items-center gap-1 px-3 py-2 text-slate-500"
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-semibold">
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate("/property-marketplace")
            }
            className="flex flex-col items-center gap-1 px-3 py-2 text-slate-500"
          >
            <Building2 className="h-5 w-5" />
            <span className="text-[10px] font-semibold">
              Invest
            </span>
          </button>

          <button
            type="button"
            className="flex flex-col items-center gap-1 px-3 py-2 text-[#00366c]"
          >
            <Sparkles className="h-5 w-5" />
            <span className="text-[10px] font-bold">
              Advisor
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/wallet")}
            className="flex flex-col items-center gap-1 px-3 py-2 text-slate-500"
          >
            <Wallet className="h-5 w-5" />
            <span className="text-[10px] font-semibold">
              Wallet
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex flex-col items-center gap-1 px-3 py-2 text-slate-500"
          >
            <User className="h-5 w-5" />
            <span className="text-[10px] font-semibold">
              Profile
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
