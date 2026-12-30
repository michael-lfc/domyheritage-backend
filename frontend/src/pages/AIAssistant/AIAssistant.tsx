import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Home,
  Loader2,
  MessageCircle,
  Moon,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { api } from "../../services/api";

// ============================================================
// API TYPES
// ============================================================

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
  nationality?: string;
  state_of_origin?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bio?: string;
  agency_name?: string;
  agency_address?: string;
  years_experience?: number;
  license_number?: string;
  created_at?: string;
  updated_at?: string;
}

interface UserResponse {
  success?: boolean;
  data?: UserProfile;
}

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface Property {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string | number;
  currency: string;
  address: string;
  city: string;
  state: string;
  bedrooms: number;
  bathrooms: number;
  is_verified: boolean;
  availability_status: string;
  view_count: number;
  avg_rating: number;
  images: PropertyImage[];
  user?: {
    id: string;
    first_name: string;
    last_name: string;
  };
  created_at: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      data?: Property[];
      meta?: {
        total: number;
        page: number;
        limit: number;
        total_pages: number;
      };
    };
  };
}

interface Investment {
  id?: string;
  amount?: string | number;
  [key: string]: unknown;
}

interface InvestmentResponse {
  success?: boolean;
  data?: {
    data?: Investment[];
    summary?: {
      total_investments: number;
      total_invested: number;
    };
  };
}

interface TransactionStatsResponse {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number;
}

interface Transaction {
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
    price: string | number;
    images: PropertyImage[];
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at: string;
    released_at?: string;
  };
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
}

interface TransactionHistoryResponse {
  data?: unknown;
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}

interface AIResponse {
  success: boolean;
  message?: string;
  data: {
    response: string;
  };
}

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: Date;
}

// ============================================================
// CONSTANTS
// ============================================================

const DEFAULT_TRANSACTION_STATS: TransactionStatsResponse = {
  total_transactions: 0,
  completed: 0,
  pending: 0,
  in_escrow: 0,
  disputed: 0,
  refunded: 0,
  total_amount_spent: 0,
};

const AI_MIN_INTERVAL = 2000;

// ============================================================
// HELPERS
// ============================================================

const formatCurrency = (
  amount: number | string,
  currency = "NGN"
): string => {
  const numericAmount =
    typeof amount === "string" ? Number(amount) : amount;

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString()}`;
  }
};

const formatDate = (date: string): string => {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return parsed.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatTransactionType = (type: string): string => {
  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatStatus = (status: string): string => {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

/**
 * Normalizes transaction API responses so the UI state
 * always contains an array.
 *
 * Handles:
 *   []
 *   { data: [] }
 *   { data: { data: [] } }
 *   { transactions: [] }
 *   { transactions: { data: [] } }
 */
const normalizeTransactions = (
  response: unknown
): Transaction[] => {
  if (Array.isArray(response)) {
    return response as Transaction[];
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const object = response as Record<string, unknown>;

  if (Array.isArray(object.data)) {
    return object.data as Transaction[];
  }

  if (
    object.data &&
    typeof object.data === "object"
  ) {
    const nestedData =
      object.data as Record<string, unknown>;

    if (Array.isArray(nestedData.data)) {
      return nestedData.data as Transaction[];
    }

    if (Array.isArray(nestedData.transactions)) {
      return nestedData.transactions as Transaction[];
    }

    if (
      nestedData.transactions &&
      typeof nestedData.transactions === "object"
    ) {
      const nestedTransactions =
        nestedData.transactions as Record<
          string,
          unknown
        >;

      if (Array.isArray(nestedTransactions.data)) {
        return nestedTransactions.data as Transaction[];
      }
    }
  }

  if (Array.isArray(object.transactions)) {
    return object.transactions as Transaction[];
  }

  if (
    object.transactions &&
    typeof object.transactions === "object"
  ) {
    const nestedTransactions =
      object.transactions as Record<
        string,
        unknown
      >;

    if (Array.isArray(nestedTransactions.data)) {
      return nestedTransactions.data as Transaction[];
    }
  }

  return [];
};

const extractAIText = (response: AIResponse): string => {
  return typeof response?.data?.response === "string"
    ? response.data.response.trim()
    : "";
};

const getErrorMessage = (
  error: unknown,
  fallback: string
): string => {
  if (
    error instanceof Error &&
    error.message
  ) {
    return error.message;
  }

  if (
    error &&
    typeof error === "object" &&
    "data" in error
  ) {
    const data = (
      error as { data?: unknown }
    ).data;

    if (
      typeof data === "string" &&
      data.trim()
    ) {
      return data;
    }

    if (
      data &&
      typeof data === "object"
    ) {
      const message = (
        data as Record<string, unknown>
      ).message;

      if (
        typeof message === "string" &&
        message.trim()
      ) {
        return message;
      }
    }
  }

  return fallback;
};

// ============================================================
// COMPONENT
// ============================================================

export default function AIAssistant() {
  const navigate = useNavigate();

  const [userProfile, setUserProfile] =
    useState<UserProfile | null>(null);

  const [properties, setProperties] =
    useState<Property[]>([]);

  const [investmentSummary, setInvestmentSummary] =
    useState({
      total_investments: 0,
      total_invested: 0,
    });

  const [transactionStats, setTransactionStats] =
    useState<TransactionStatsResponse>(
      DEFAULT_TRANSACTION_STATS
    );

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [messages, setMessages] =
    useState<Message[]>([
      {
        id: "welcome",
        sender: "assistant",
        text: "Hello! I'm your DomyHeritage AI Assistant. I can help you with property opportunities, investments, transactions, escrow activity, and your account activity.",
        timestamp: new Date(),
      },
    ]);

  const [input, setInput] =
    useState("");

  const [sending, setSending] =
    useState(false);

  const [chatError, setChatError] =
    useState<string | null>(null);

  const [lastAIRequestAt, setLastAIRequestAt] =
    useState(0);

  const chatContainerRef =
    useRef<HTMLDivElement | null>(null);

  // ============================================================
  // LOAD ASSISTANT DATA
  // ============================================================

  const loadAssistantData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        userResponse,
        propertiesResponse,
        investmentsResponse,
        transactionStatsResponse,
        transactionHistoryResponse,
      ] = await Promise.allSettled([
        api<UserResponse>(
          "/user/fetch-user"
        ),

        api<PropertyResponse>(
          "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest"
        ),

        api<InvestmentResponse>(
          "/investment/my-investments"
        ),

        api<TransactionStatsResponse>(
          "/transaction/stats/my-stat"
        ),

        api<TransactionHistoryResponse>(
          "/transaction/my-history?page=1&limit=5&order=desc"
        ),
      ]);

      // --------------------------------------------------------
      // USER
      // --------------------------------------------------------

      if (
        userResponse.status === "fulfilled"
      ) {
        setUserProfile(
          userResponse.value?.data ?? null
        );
      }

      // --------------------------------------------------------
      // APPROVED PROPERTIES
      // --------------------------------------------------------

      if (
        propertiesResponse.status === "fulfilled"
      ) {
        const approvedProperties =
          propertiesResponse.value?.data?.data?.data ??
          [];

        setProperties(
          Array.isArray(approvedProperties)
            ? approvedProperties
            : []
        );
      }

      // --------------------------------------------------------
      // INVESTMENTS
      // --------------------------------------------------------

      if (
        investmentsResponse.status ===
        "fulfilled"
      ) {
        const summary =
          investmentsResponse.value?.data
            ?.summary;

        setInvestmentSummary(
          summary ?? {
            total_investments: 0,
            total_invested: 0,
          }
        );
      }

      // --------------------------------------------------------
      // TRANSACTION STATS
      // --------------------------------------------------------

      if (
        transactionStatsResponse.status ===
        "fulfilled"
      ) {
        setTransactionStats(
          transactionStatsResponse.value ??
            DEFAULT_TRANSACTION_STATS
        );
      }

      // --------------------------------------------------------
      // TRANSACTION HISTORY
      // --------------------------------------------------------

      if (
        transactionHistoryResponse.status ===
        "fulfilled"
      ) {
        const transactionList =
          normalizeTransactions(
            transactionHistoryResponse.value
          );

        setTransactions(transactionList);
      }

      const failedRequests = [
        userResponse,
        propertiesResponse,
        investmentsResponse,
        transactionStatsResponse,
        transactionHistoryResponse,
      ].filter(
        (result) =>
          result.status === "rejected"
      );

      if (failedRequests.length > 0) {
        setError(
          "Some assistant information could not be loaded. You can still use the AI assistant."
        );
      }
    } catch (err) {
      console.error(
        "Failed to load AI Assistant data:",
        err
      );

      setError(
        getErrorMessage(
          err,
          "Unable to load assistant data."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAssistantData();
  }, []);

  // ============================================================
  // DERIVED DATA
  // ============================================================

  const firstName =
    userProfile?.first_name || "there";

  const initials = useMemo(() => {
    const first =
      userProfile?.first_name
        ?.charAt(0)
        .toUpperCase() || "";

    const last =
      userProfile?.last_name
        ?.charAt(0)
        .toUpperCase() || "";

    return `${first}${last}` || "DH";
  }, [userProfile]);

  const recentTransactions = useMemo(
    () =>
      Array.isArray(transactions)
        ? transactions.slice(0, 3)
        : [],
    [transactions]
  );

  // ============================================================
  // AUTO-SCROLL CHAT
  // ============================================================

  useEffect(() => {
    const container =
      chatContainerRef.current;

    if (!container) {
      return;
    }

    container.scrollTop =
      container.scrollHeight;
  }, [messages, sending]);

  // ============================================================
  // AI API
  // ============================================================

  const askAI = async (question: string): Promise<string> => {
    const prompt = question.trim();

    if (!prompt) {
      throw new Error("Please enter a message.");
    }

    if (prompt.length > 4000) {
      throw new Error("Your message must be 4,000 characters or fewer.");
    }

    const elapsed = Date.now() - lastAIRequestAt;
    if (lastAIRequestAt > 0 && elapsed < AI_MIN_INTERVAL) {
      const remaining = Math.ceil((AI_MIN_INTERVAL - elapsed) / 1000);
      throw new Error(
        `Please wait ${remaining} second${remaining === 1 ? "" : "s"} before sending another question.`,
      );
    }

    setLastAIRequestAt(Date.now());

    try {
      const response = await api<AIResponse>("/ai/assistant", {
        method: "POST",
        body: JSON.stringify({ prompt }),
      });

      if (response?.success !== true) {
        throw new Error(
          response?.message ||
            "The AI assistant could not answer that request. Please try again.",
        );
      }

      const answer = extractAIText(response);
      if (!answer) {
        throw new Error("The AI assistant returned an empty response.");
      }

      return answer;
    } catch (error) {
      const status =
        error && typeof error === "object" && "status" in error
          ? (error as { status?: number }).status
          : undefined;

      if (status === 400) {
        throw new Error(
          "Please check your message. It must be 4,000 characters or fewer.",
        );
      }

      if (status === 401 || status === 403) {
        navigate("/login");
        throw new Error("Your session has expired. Please log in again.");
      }

      if (status === 429) {
        throw new Error(
          "You're sending messages too quickly. Please wait a few seconds and try again.",
        );
      }

      if (status === 503) {
        throw new Error(
          getErrorMessage(
            error,
            "The AI assistant is temporarily unavailable. Please try again shortly.",
          ),
        );
      }

      throw error;
    }
  };

  const handleSendMessage = async () => {
    const trimmedInput =
      input.trim();

    if (
      !trimmedInput ||
      sending
    ) {
      return;
    }

    setChatError(null);

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: trimmedInput,
      timestamp: new Date(),
    };

    setMessages((current) => [
      ...current,
      userMessage,
    ]);

    setInput("");
    setSending(true);

    try {
      const assistantText =
        await askAI(trimmedInput);

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        sender: "assistant",
        text: assistantText,
        timestamp: new Date(),
      };

      setMessages((current) => [
        ...current,
        assistantMessage,
      ]);
    } catch (err) {
      console.error(
        "AI Assistant request failed:",
        err
      );

      setChatError(
        getErrorMessage(
          err,
          "Unable to get a response from the AI assistant."
        )
      );
    } finally {
      setSending(false);
    }
  };

  // ============================================================
  // QUICK QUESTIONS
  // ============================================================

  const handleQuickQuestion = (
    question: string
  ) => {
    if (sending) {
      return;
    }

    setInput(question);
  };

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void handleSendMessage();
    }
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc]">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#00366c]" />

          <div>
            <p className="text-lg font-semibold text-[#00366c]">
              Preparing for DomyHeritage
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Loading your assistant data...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // MAIN
  // ============================================================

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        {/* ======================================================
            HEADER
        ====================================================== */}

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Sparkles className="h-5 w-5" />
              </div>

              <span className="text-sm font-semibold uppercase tracking-wide text-[#00366c]">
                DomyHeritage AI
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Hello, {firstName}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Your intelligent property and investment
              assistant.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {/* DARK MODE SWITCH */}

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/ai-assistant-darkmode"
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c] hover:bg-slate-50 hover:text-[#00366c]"
              aria-label="Switch to dark mode"
              title="Switch to dark mode"
            >
              <Moon className="h-4 w-4" />
              <span className="hidden sm:inline">
                Dark Mode
              </span>
            </button>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              {userProfile?.avatar ? (
                <img
                  src={userProfile.avatar}
                  alt={`${userProfile.first_name} ${userProfile.last_name}`}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-sm font-bold text-white">
                  {initials}
                </div>
              )}

              <div>
                <p className="text-sm font-semibold">
                  {userProfile?.first_name}{" "}
                  {userProfile?.last_name}
                </p>

                <p className="text-xs capitalize text-slate-500">
                  {userProfile?.role || "User"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ======================================================
            DATA ERROR
        ====================================================== */}

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />

            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Unable to load some assistant data
              </p>

              <p className="mt-1 text-sm">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadAssistantData()
              }
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* ======================================================
            STAT CARDS
        ====================================================== */}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <Building2 className="h-5 w-5" />
              </div>

              <span className="text-xs font-medium text-slate-400">
                Approved
              </span>
            </div>

            <p className="text-2xl font-bold">
              {properties.length}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Property opportunities
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <TrendingUp className="h-5 w-5" />
              </div>

              <span className="text-xs font-medium text-slate-400">
                Portfolio
              </span>
            </div>

            <p className="text-2xl font-bold">
              {investmentSummary.total_investments}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total investments
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wallet className="h-5 w-5" />
              </div>

              <span className="text-xs font-medium text-slate-400">
                Invested
              </span>
            </div>

            <p className="text-xl font-bold">
              {formatCurrency(
                investmentSummary.total_invested
              )}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total invested
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <MessageCircle className="h-5 w-5" />
              </div>

              <span className="text-xs font-medium text-slate-400">
                Activity
              </span>
            </div>

            <p className="text-2xl font-bold">
              {transactionStats.total_transactions}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total transactions
            </p>
          </div>
        </div>

        {/* ======================================================
            CONTENT
        ====================================================== */}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* ====================================================
              AI CHAT
          ==================================================== */}

          <section className="flex min-h-[620px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <Bot className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <h2 className="font-bold">
                    AI Assistant
                  </h2>

                  <p className="text-xs text-slate-500">
                    Ask about properties, investments,
                    transactions or DomyHeritage.
                  </p>
                </div>

                <div className="ml-auto hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold text-emerald-700 sm:flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  AI Online
                </div>
              </div>
            </div>

            {/* CHAT MESSAGES */}

            <div
              ref={chatContainerRef}
              className="flex-1 space-y-4 overflow-y-auto p-5"
            >
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.sender === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[85%] ${
                      message.sender === "user"
                        ? "rounded-br-md bg-[#00366c] text-white"
                        : "rounded-bl-md bg-slate-100 text-slate-700"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">
                      {message.text}
                    </p>

                    <p
                      className={`mt-1 text-[10px] ${
                        message.sender === "user"
                          ? "text-blue-100"
                          : "text-slate-400"
                      }`}
                    >
                      {message.timestamp.toLocaleTimeString(
                        "en-NG",
                        {
                          hour: "numeric",
                          minute: "2-digit",
                        }
                      )}
                    </p>
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Thinking...
                  </div>
                </div>
              )}

              {chatError && (
                <div className="flex justify-start">
                  <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:max-w-[85%]">
                    <div className="flex items-start gap-2">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />

                      <div>
                        <p className="font-semibold">
                          Assistant request failed
                        </p>

                        <p className="mt-1">
                          {chatError}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* QUICK QUESTIONS */}

            <div className="border-t border-slate-100 px-4 pb-3 pt-3">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {[
                  "Show me my investments",
                  "How much have I invested?",
                  "Tell me about available properties",
                  "What is my transaction activity?",
                ].map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() =>
                      handleQuickQuestion(question)
                    }
                    disabled={sending}
                    className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>

            {/* CHAT INPUT */}

            <div className="border-t border-slate-200 p-4">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-[#00366c] focus-within:bg-white">
                <input
                  value={input}
                  onChange={(event) =>
                    setInput(event.target.value)
                  }
                  onKeyDown={handleKeyDown}
                  placeholder="Ask the DomyHeritage AI assistant..."
                  className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-400"
                  disabled={sending}
                  maxLength={4000}
                  aria-label="Ask DomyHeritage AI"
                />

                <button
                  type="button"
                  onClick={() =>
                    void handleSendMessage()
                  }
                  disabled={
                    !input.trim() ||
                    sending
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between gap-3 text-[10px] text-slate-400">
                <p>AI responses are generated by DomyHeritage.</p>
                <p>{input.length}/4000</p>
              </div>
            </div>
          </section>

          {/* ====================================================
              RIGHT COLUMN
          ==================================================== */}

          <div className="space-y-6">
            {/* INVESTMENT SUMMARY */}

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold">
                    Investment Portfolio
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Your current investment position
                  </p>
                </div>

                <TrendingUp className="h-5 w-5 text-[#00366c]" />
              </div>

              <div className="rounded-2xl bg-[#f7f9fc] p-4">
                <p className="text-xs text-slate-500">
                  Total invested
                </p>

                <p className="mt-1 text-2xl font-bold text-[#00366c]">
                  {formatCurrency(
                    investmentSummary.total_invested
                  )}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white p-3">
                    <p className="text-xs text-slate-400">
                      Investments
                    </p>

                    <p className="mt-1 font-bold">
                      {investmentSummary.total_investments}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white p-3">
                    <p className="text-xs text-slate-400">
                      Transactions
                    </p>

                    <p className="mt-1 font-bold">
                      {transactionStats.total_transactions}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    "/investment-opportunities"
                  )
                }
                className="mt-4 flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
              >
                View Investment Opportunities
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>

            {/* APPROVED PROPERTIES */}

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold">
                    Property Opportunities
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Recently approved properties
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      "/property-search-filters"
                    )
                  }
                  className="text-xs font-semibold text-[#00366c]"
                >
                  View All
                </button>
              </div>

              <div className="space-y-3">
                {properties.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 p-5 text-center">
                    <Home className="mx-auto h-7 w-7 text-slate-400" />

                    <p className="mt-2 text-sm font-medium">
                      No approved properties
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      New opportunities will appear here.
                    </p>
                  </div>
                ) : (
                  properties
                    .slice(0, 3)
                    .map((property) => {
                      const primaryImage =
                        property.images?.find(
                          (image) =>
                            image.is_primary
                        )?.image_url ||
                        property.images?.find(
                          (image) =>
                            image.is_primary
                        )?.url ||
                        property.images?.[0]
                          ?.image_url ||
                        property.images?.[0]?.url ||
                        "";

                      return (
                        <button
                          key={property.id}
                          type="button"
                          onClick={() =>
                            navigate(
                              `/property/${property.id}`
                            )
                          }
                          className="flex w-full gap-3 rounded-2xl border border-slate-100 p-2 text-left transition hover:border-slate-200 hover:bg-slate-50"
                        >
                          <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                            {primaryImage ? (
                              <img
                                src={primaryImage}
                                alt={
                                  property.property_title
                                }
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Building2 className="h-6 w-6 text-slate-400" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 py-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-semibold">
                                {
                                  property.property_title
                                }
                              </p>

                              {property.is_verified && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              )}
                            </div>

                            <p className="mt-1 truncate text-xs text-slate-500">
                              {property.city},{" "}
                              {property.state}
                            </p>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-[#00366c]">
                                {formatCurrency(
                                  property.price,
                                  property.currency
                                )}
                              </p>

                              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium capitalize text-slate-600">
                                {
                                  property.property_category
                                }
                              </span>
                            </div>
                          </div>

                          <ChevronRight className="mt-8 h-4 w-4 shrink-0 text-slate-400" />
                        </button>
                      );
                    })
                )}
              </div>
            </section>

            {/* RECENT TRANSACTIONS */}

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold">
                    Recent Activity
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Your latest transactions
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/transactions")
                  }
                  className="text-xs font-semibold text-[#00366c]"
                >
                  View All
                </button>
              </div>

              <div className="space-y-3">
                {recentTransactions.length ===
                0 ? (
                  <div className="rounded-2xl bg-slate-50 p-5 text-center">
                    <Clock3 className="mx-auto h-7 w-7 text-slate-400" />

                    <p className="mt-2 text-sm font-medium">
                      No recent transactions
                    </p>
                  </div>
                ) : (
                  recentTransactions.map(
                    (transaction) => {
                      const isCompleted =
                        transaction.status ===
                        "completed";

                      const isFailed =
                        transaction.status ===
                          "failed" ||
                        transaction.status ===
                          "refunded";

                      return (
                        <button
                          key={transaction.id}
                          type="button"
                          onClick={() =>
                            navigate(
                              `/transactions/${transaction.id}`
                            )
                          }
                          className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 p-3 text-left transition hover:bg-slate-50"
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              isCompleted
                                ? "bg-emerald-50 text-emerald-600"
                                : isFailed
                                  ? "bg-red-50 text-red-600"
                                  : "bg-amber-50 text-amber-600"
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : isFailed ? (
                              <XCircle className="h-5 w-5" />
                            ) : (
                              <Clock3 className="h-5 w-5" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {transaction
                                .property
                                ?.property_title ||
                                formatTransactionType(
                                  transaction.type
                                )}
                            </p>

                            <p className="mt-1 truncate text-xs text-slate-500">
                              {formatTransactionType(
                                transaction.type
                              )}{" "}
                              ·{" "}
                              {formatStatus(
                                transaction.status
                              )}
                            </p>

                            <p className="mt-1 text-[11px] text-slate-400">
                              {formatDate(
                                transaction.created_at
                              )}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-sm font-bold text-[#00366c]">
                              {formatCurrency(
                                transaction.amount,
                                transaction.currency
                              )}
                            </p>

                            <ChevronRight className="ml-auto mt-1 h-4 w-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    }
                  )
                )}
              </div>
            </section>
          </div>
        </div>

        {/* ======================================================
            TRANSACTION OVERVIEW
        ====================================================== */}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="font-bold">
              Transaction Overview
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Current statistics from your account
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                Total
              </p>

              <p className="mt-1 text-xl font-bold">
                {
                  transactionStats.total_transactions
                }
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs text-emerald-700">
                Completed
              </p>

              <p className="mt-1 text-xl font-bold text-emerald-700">
                {transactionStats.completed}
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 p-4">
              <p className="text-xs text-amber-700">
                Pending
              </p>

              <p className="mt-1 text-xl font-bold text-amber-700">
                {transactionStats.pending}
              </p>
            </div>

            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="text-xs text-blue-700">
                In Escrow
              </p>

              <p className="mt-1 text-xl font-bold text-blue-700">
                {transactionStats.in_escrow}
              </p>
            </div>

            <div className="rounded-2xl bg-red-50 p-4">
              <p className="text-xs text-red-700">
                Disputed
              </p>

              <p className="mt-1 text-xl font-bold text-red-700">
                {transactionStats.disputed}
              </p>
            </div>

            <div className="rounded-2xl bg-violet-50 p-4">
              <p className="text-xs text-violet-700">
                Refunded
              </p>

              <p className="mt-1 text-xl font-bold text-violet-700">
                {transactionStats.refunded}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-[#00366c] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-blue-100">
                Total amount spent
              </p>

              <p className="mt-1 text-2xl font-bold">
                {formatCurrency(
                  transactionStats.total_amount_spent
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/transactions")
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100"
            >
              View Transactions
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
