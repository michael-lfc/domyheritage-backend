import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ChangeEvent,
  FormEvent,
} from "react";
import {
  ArrowLeft,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Loader2,
  Menu,
  Paperclip,
  Send,
  Settings,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import api from "../../services/api";

type Strategy = {
  id: string;
  title: string;
  description: string;
  icon: string;
  iconClass: string;
  tags: string[];
  recommended?: boolean;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
};

type Property = {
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
  interior_features?: string[];
  images?: Array<
    string | {
      url?: string;
      image_url?: string;
      secure_url?: string;
    }
  >;
  amenities?: Array<
    string | {
      name?: string;
      title?: string;
    }
  >;
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachment?: string;
};

type UploadResponse = {
  success?: boolean;
  data?: unknown;
  message?: string;
  url?: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

const strategies: Strategy[] = [
  {
    id: "step-down",
    title: "Dynamic Step-Down Strategy",
    description:
      "Anchor your initial counter-offer at $2.85M and create room for a structured negotiation based on market evidence.",
    icon: "↘",
    iconClass: "bg-blue-50 text-[#00366c]",
    tags: [
      "Historical Comps",
      "Days on Market",
      "High Confidence",
    ],
    recommended: true,
  },
  {
    id: "contingency",
    title: "Contingency Neutralizer",
    description:
      "Reduce non-structural inspection contingencies while preserving protections that materially affect the transaction.",
    icon: "◈",
    iconClass: "bg-amber-50 text-amber-700",
    tags: [
      "Offer Strength",
      "Low Price Impact",
    ],
  },
  {
    id: "equity",
    title: "Equity Leveraged Play",
    description:
      "Use a cash-heavy offer structure to strengthen the proposal while protecting your financing position.",
    icon: "◆",
    iconClass: "bg-emerald-50 text-emerald-700",
    tags: [
      "Financing",
      "Rate Protection",
    ],
  },
  {
    id: "wait-watch",
    title: "The Wait & Watch",
    description:
      "Hold the counter-offer for up to 48 hours to create additional room for seller flexibility and market timing.",
    icon: "◷",
    iconClass: "bg-purple-50 text-purple-700",
    tags: [
      "Market Timing",
      "Seller Flexibility",
    ],
  },
];

const fallbackProperty: Property = {
  property_title: "Belvedere Unit 402",
  property_type: "Residential",
  property_category: "Buy",
  price: 2850000,
  currency: "USD",
  address: "Heritage District",
  city: "Lagos",
  state: "Lagos",
  country: "Nigeria",
  bedrooms: 4,
  bathrooms: 3,
  parking_spaces: 2,
  images: [],
  is_verified: true,
};

function getResponseData<T>(
  response: unknown,
): T | undefined {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    return (
      response as ApiEnvelope<T>
    ).data;
  }

  return undefined;
}

function getImageUrl(
  property?: Property | null,
): string | null {
  const firstImage = property?.images?.[0];

  if (typeof firstImage === "string") {
    return firstImage;
  }

  if (
    firstImage &&
    typeof firstImage === "object"
  ) {
    return (
      firstImage.url ||
      firstImage.image_url ||
      firstImage.secure_url ||
      null
    );
  }

  return null;
}

function formatPrice(
  price: Property["price"],
  currency?: string,
): string {
  if (
    price === undefined ||
    price === null ||
    price === ""
  ) {
    return "Price unavailable";
  }

  const numericPrice =
    typeof price === "number"
      ? price
      : Number(
          String(price).replace(/,/g, ""),
        );

  if (!Number.isFinite(numericPrice)) {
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
}

function getPropertyLocation(
  property: Property,
): string {
  return [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter(Boolean)
    .join(", ") || "Heritage District";
}

function getUserName(
  user?: UserProfile | null,
): string {
  const name = [
    user?.first_name,
    user?.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  return name || "You";
}

function getUploadUrl(
  response: UploadResponse,
): string | null {
  if (typeof response?.url === "string") {
    return response.url;
  }

  if (typeof response?.data === "string") {
    return response.data;
  }

  if (
    response?.data &&
    typeof response.data === "object"
  ) {
    const data =
      response.data as Record<string, unknown>;

    const candidate =
      data.url ||
      data.secure_url ||
      data.image_url ||
      data.file_url;

    return typeof candidate === "string"
      ? candidate
      : null;
  }

  return null;
}

export default function HeritageAIEnhancedSuggestions() {
  const navigate = useNavigate();
  const [searchParams] =
    useSearchParams();

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("id") ||
    localStorage.getItem(
      "heritage_ai_property_id",
    );

  const [selectedStrategy, setSelectedStrategy] =
    useState("step-down");

  const [marketProgress, setMarketProgress] =
    useState(82);

  const [riskProgress, setRiskProgress] =
    useState(45);

  const [message, setMessage] =
    useState("");

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [applied, setApplied] =
    useState(false);

  const [user, setUser] =
    useState<UserProfile | null>(null);

  const [property, setProperty] =
    useState<Property | null>(null);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [uploadedFile, setUploadedFile] =
    useState<string | null>(null);

  const [uploading, setUploading] =
    useState(false);

  const [loadingProperty, setLoadingProperty] =
    useState(false);

  const [loadingUser, setLoadingUser] =
    useState(false);

  const [
    loadingNotifications,
    setLoadingNotifications,
  ] = useState(false);

  const [sending, setSending] =
    useState(false);

  const [chatMessages, setChatMessages] =
    useState<ChatMessage[]>([]);

  const [error, setError] =
    useState<string | null>(null);

  const [uploadError, setUploadError] =
    useState<string | null>(null);

  const activeProperty =
    property || fallbackProperty;

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !notification.is_read,
      ).length,
    [notifications],
  );

  const selectedStrategyObject =
    useMemo(
      () =>
        strategies.find(
          (strategy) =>
            strategy.id === selectedStrategy,
        ) || strategies[0],
      [selectedStrategy],
    );

  const loadUser =
    useCallback(async () => {
      setLoadingUser(true);

      try {
        const response =
          await api<
            ApiEnvelope<UserProfile>
          >("/user/fetch-user");

        const data =
          getResponseData<UserProfile>(
            response,
          );

        if (data) {
          setUser(data);
        }
      } catch (requestError) {
        console.error(
          "Failed to load user profile:",
          requestError,
        );
      } finally {
        setLoadingUser(false);
      }
    }, []);

  const loadNotifications =
    useCallback(async () => {
      setLoadingNotifications(true);

      try {
        const response =
          await api<unknown>(
            "/notification/my-notifications",
          );

        let data: unknown = response;

        if (
          response &&
          typeof response === "object" &&
          "data" in response
        ) {
          data = (
            response as ApiEnvelope<unknown>
          ).data;
        }

        if (Array.isArray(data)) {
          setNotifications(
            data as Notification[],
          );
        }
      } catch (requestError) {
        console.error(
          "Failed to load notifications:",
          requestError,
        );
      } finally {
        setLoadingNotifications(false);
      }
    }, []);

  const loadProperty =
    useCallback(async () => {
      if (!propertyId) {
        setProperty(null);
        return;
      }

      setLoadingProperty(true);
      setError(null);

      try {
        const response =
          await api<ApiEnvelope<Property>>(
            `/property/${encodeURIComponent(propertyId)}`,
          );

        const data =
          getResponseData<Property>(
            response,
          );

        if (data) {
          setProperty(data);
        }
      } catch (requestError) {
        console.error(
          "Failed to load property:",
          requestError,
        );

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load property.",
        );
      } finally {
        setLoadingProperty(false);
      }
    }, [propertyId]);

  useEffect(() => {
    void loadUser();
    void loadNotifications();
    void loadProperty();
  }, [
    loadUser,
    loadNotifications,
    loadProperty,
  ]);

  useEffect(() => {
    const marketTimer =
      window.setTimeout(() => {
        setMarketProgress(82);
      }, 300);

    const riskTimer =
      window.setTimeout(() => {
        setRiskProgress(45);
      }, 500);

    return () => {
      window.clearTimeout(marketTimer);
      window.clearTimeout(riskTimer);
    };
  }, []);

  const handleSend = async (
    event?: FormEvent<HTMLFormElement>,
  ) => {
    event?.preventDefault();

    const prompt = message.trim();

    if (!prompt || sending) {
      return;
    }

    setError(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
      attachment:
        uploadedFile || undefined,
    };

    setChatMessages((current) => [
      ...current,
      userMessage,
    ]);

    setMessage("");
    setSending(true);

    try {
      const response =
        await api<
          ApiEnvelope<{
            response: string;
          }>
        >("/ai/assistant", {
          method: "POST",
          body: JSON.stringify({
            prompt,
          }),
        });

      const aiResponse =
        getResponseData<{
          response: string;
        }>(response);

      const assistantText =
        aiResponse?.response ||
        "I received your request, but no response was returned.";

      setChatMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: assistantText,
        },
      ]);

      setUploadedFile(null);
    } catch (requestError) {
      console.error(
        "AI assistant request failed:",
        requestError,
      );

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to contact the DomyHeritage AI Assistant.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleApply = () => {
    setApplied(true);

    window.setTimeout(() => {
      setApplied(false);
    }, 2200);
  };

  const handleFileSelected = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    setUploadError(null);

    const maxSize =
      5 * 1024 * 1024;

    if (file.size > maxSize) {
      setUploadError(
        "File must be 5 MB or smaller.",
      );

      event.target.value = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
    ];

    const isAllowed =
      allowedTypes.includes(file.type) ||
      /\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(
        file.name,
      );

    if (!isAllowed) {
      setUploadError(
        "Please select an image or PDF file.",
      );

      event.target.value = "";
      return;
    }

    const formData =
      new FormData();

    formData.append("file", file);

    setUploading(true);

    try {
      const response =
        await api<UploadResponse>(
          "/upload",
          {
            method: "POST",
            body: formData,
          },
        );

      const url =
        getUploadUrl(response);

      if (!url) {
        throw new Error(
          "The upload completed, but the server did not return a file URL.",
        );
      }

      setUploadedFile(url);
    } catch (requestError) {
      console.error(
        "File upload failed:",
        requestError,
      );

      setUploadError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to upload the file.",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleNotificationClick =
    async () => {
      const unread =
        notifications.find(
          (notification) =>
            !notification.is_read,
        );

      if (unread) {
        try {
          await api(
            `/notification/${encodeURIComponent(unread.id)}/read`,
            {
              method: "PATCH",
            },
          );

          setNotifications(
            (current) =>
              current.map(
                (notification) =>
                  notification.id ===
                  unread.id
                    ? {
                        ...notification,
                        is_read: true,
                      }
                    : notification,
              ),
          );
        } catch (requestError) {
          console.error(
            "Failed to mark notification as read:",
            requestError,
          );
        }
      }

      navigate("/notifications");
    };

  const handleMarkAllNotificationsRead =
    async () => {
      try {
        await api(
          "/notification/read-all",
          {
            method: "PATCH",
          },
        );

        setNotifications(
          (current) =>
            current.map(
              (notification) => ({
                ...notification,
                is_read: true,
              }),
            ),
        );
      } catch (requestError) {
        console.error(
          "Failed to mark all notifications as read:",
          requestError,
        );
      }
    };

  const imageUrl =
    getImageUrl(activeProperty);

  const location =
    getPropertyLocation(
      activeProperty,
    );

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() =>
              navigate("/dashboard")
            }
            className="flex items-center gap-2"
            aria-label="Go to dashboard"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-lg font-bold text-white">
              D
            </div>

            <span className="hidden text-lg font-bold tracking-tight text-[#00366c] sm:block">
              DomyHeritage
            </span>
          </button>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() =>
                navigate("/messages")
              }
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Messages
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/negotiations")
              }
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Negotiations
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/document-vault",
                )
              }
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Documents
            </button>

            <button
              type="button"
              onClick={
                handleNotificationClick
              }
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[10px] font-bold text-[#00366c]">
                  {unreadCount > 9
                    ? "9+"
                    : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/settings")
              }
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/profile")
              }
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-100"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-white">
                  <User className="h-4 w-4" />
                </div>
              )}

              <span className="max-w-28 truncate text-sm font-medium">
                {loadingUser
                  ? "Loading..."
                  : getUserName(user)}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setMobileMenuOpen(
                (current) => !current,
              )
            }
            className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label="Open menu"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-b border-slate-200 bg-white px-4 py-3 shadow-lg md:hidden">
            <div className="space-y-1">
              {[
                ["Messages", "/messages"],
                [
                  "Negotiations",
                  "/negotiations",
                ],
                [
                  "Documents",
                  "/document-vault",
                ],
                [
                  "Notifications",
                  "/notifications",
                ],
                ["Settings", "/settings"],
                ["Profile", "/profile"],
              ].map(
                ([label, path]) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(
                        false,
                      );
                      navigate(path);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <span>{label}</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ),
              )}

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={
                    handleMarkAllNotificationsRead
                  }
                  className="mt-2 w-full rounded-xl bg-[#00366c] px-3 py-3 text-sm font-semibold text-white"
                >
                  Mark all notifications as
                  read
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-12 pt-24 sm:px-6">
        <div className="mb-6 flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(-1)
            }
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div>
            <p className="text-sm font-medium text-[#0b4d91]">
              Negotiation workspace
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Heritage AI Strategy Hub
            </h1>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <X className="mt-0.5 h-4 w-4 shrink-0" />

            <div className="flex-1">
              {error}
            </div>

            <button
              type="button"
              onClick={() =>
                setError(null)
              }
              className="font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0 space-y-6">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#00366c] text-white">
                  <Bot className="h-6 w-6" />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-[#00366c]">
                      Heritage AI
                    </h2>

                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Online
                    </span>
                  </div>

                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    AI-powered negotiation guidance
                    grounded in your DomyHeritage
                    property data.
                  </p>
                </div>
              </div>

              {chatMessages.length ===
              0 ? (
                <div className="space-y-4">
                  <div className="max-w-2xl rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-700">
                    I’ve analyzed the available
                    property context and prepared
                    negotiation strategies for you.
                  </div>

                  <div className="ml-auto max-w-2xl rounded-2xl rounded-tr-md bg-[#00366c] px-4 py-3 text-sm leading-6 text-white">
                    Which strategy gives me the
                    strongest position without
                    unnecessarily increasing the
                    offer?
                  </div>

                  <div className="max-w-2xl rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-700">
                    Start with the Dynamic
                    Step-Down Strategy. I can also
                    answer specific questions about
                    the property, pricing,
                    availability, location, or your
                    negotiation approach.
                  </div>
                </div>
              ) : (
                <div className="max-h-[520px] space-y-4 overflow-y-auto pr-1">
                  {chatMessages.map(
                    (chat) => (
                      <div
                        key={chat.id}
                        className={
                          chat.role ===
                          "user"
                            ? "ml-auto max-w-2xl rounded-2xl rounded-tr-md bg-[#00366c] px-4 py-3 text-sm leading-6 text-white"
                            : "max-w-2xl rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-700"
                        }
                      >
                        <p className="whitespace-pre-wrap">
                          {chat.content}
                        </p>

                        {chat.attachment && (
                          <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs">
                            <FileText className="h-4 w-4" />
                            Attachment uploaded
                          </div>
                        )}
                      </div>
                    ),
                  )}

                  {sending && (
                    <div className="flex max-w-2xl items-center gap-2 rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-sm text-slate-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Heritage AI is analyzing
                      your request...
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#D4A017]" />
                    <h2 className="text-lg font-bold text-[#00366c]">
                      Recommended Strategies
                    </h2>
                  </div>

                  <p className="mt-1 text-sm text-slate-500">
                    Select a strategy to review
                    its negotiation approach.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedStrategy(
                      strategies[0].id,
                    )
                  }
                  className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:block"
                >
                  Compare All
                </button>
              </div>

              <div className="grid gap-3">
                {strategies.map(
                  (strategy) => {
                    const isSelected =
                      selectedStrategy ===
                      strategy.id;

                    return (
                      <button
                        key={strategy.id}
                        type="button"
                        onClick={() =>
                          setSelectedStrategy(
                            strategy.id,
                          )
                        }
                        className={`w-full rounded-2xl border p-4 text-left transition ${
                          isSelected
                            ? "border-[#00366c] bg-blue-50/50 ring-1 ring-[#00366c]"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl font-bold ${strategy.iconClass}`}
                          >
                            {strategy.icon}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-slate-900">
                                {
                                  strategy.title
                                }
                              </h3>

                              {strategy.recommended && (
                                <span className="rounded-full bg-[#ffc641] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#00366c]">
                                  Recommended
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-sm leading-6 text-slate-500">
                              {
                                strategy.description
                              }
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">
                              {strategy.tags.map(
                                (tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600"
                                  >
                                    {tag}
                                  </span>
                                ),
                              )}
                            </div>
                          </div>

                          <div
                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-[#00366c] bg-[#00366c] text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {isSelected && (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  },
                )}
              </div>

              <div className="mt-5 rounded-2xl bg-[#f7f9fc] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                    <Sparkles className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Selected strategy
                    </p>

                    <p className="mt-1 font-semibold text-[#00366c]">
                      {
                        selectedStrategyObject.title
                      }
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleApply}
                    disabled={applied}
                    className="shrink-0 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-default"
                  >
                    {applied ? (
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        Applied
                      </span>
                    ) : (
                      "Apply Strategy"
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4">
                <h2 className="font-bold text-[#00366c]">
                  Ask Heritage AI
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Ask a question about this
                  property or your negotiation.
                </p>
              </div>

              {uploadedFile && (
                <div className="mb-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-emerald-700">
                    <FileText className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-emerald-800">
                      File uploaded
                      successfully
                    </p>

                    <p className="truncate text-[11px] text-emerald-600">
                      Ready to reference in your
                      conversation
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setUploadedFile(
                        null,
                      )
                    }
                    className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-100"
                    aria-label="Remove attachment"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {uploadError && (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  {uploadError}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-2"
              >
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    disabled={
                      uploading ||
                      sending
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-white hover:text-[#00366c] disabled:opacity-50"
                    aria-label="Attach image or PDF"
                  >
                    {uploading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Paperclip className="h-5 w-5" />
                    )}
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,application/pdf"
                    onChange={
                      handleFileSelected
                    }
                    className="hidden"
                  />

                  <textarea
                    value={message}
                    onChange={(event) =>
                      setMessage(
                        event.target.value,
                      )
                    }
                    onKeyDown={(event) => {
                      if (
                        event.key ===
                          "Enter" &&
                        !event.shiftKey
                      ) {
                        event.preventDefault();

                        if (
                          message.trim() &&
                          !sending
                        ) {
                          void handleSend();
                        }
                      }
                    }}
                    rows={1}
                    placeholder="Ask Heritage AI..."
                    disabled={sending}
                    className="max-h-32 min-h-11 flex-1 resize-none border-0 bg-transparent px-2 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                  />

                  <button
                    type="submit"
                    disabled={
                      !message.trim() ||
                      sending
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                  >
                    {sending ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Send className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </form>

              <p className="mt-2 text-[11px] text-slate-400">
                AI requests are rate-limited by
                the backend. Avoid rapidly sending
                multiple requests.
              </p>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
              <div className="relative h-48 bg-slate-100">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={
                      activeProperty.property_title ||
                      "Property"
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                    <ImageIcon className="h-10 w-10" />

                    <span className="mt-2 text-xs">
                      Property image unavailable
                    </span>
                  </div>
                )}

                {activeProperty.is_verified && (
                  <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#0b4d91]">
                      Property context
                    </p>

                    <h2 className="mt-1 truncate text-lg font-bold text-[#00366c]">
                      {activeProperty.property_title ||
                        "Belvedere Unit 402"}
                    </h2>
                  </div>

                  {loadingProperty && (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#00366c]" />
                  )}
                </div>

                <p className="mt-2 text-sm text-slate-500">
                  {location}
                </p>

                <p className="mt-4 text-2xl font-bold text-[#00366c]">
                  {formatPrice(
                    activeProperty.price,
                    activeProperty.currency,
                  )}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-lg font-bold text-slate-900">
                      {
                        activeProperty.bedrooms ??
                        "—"
                      }
                    </p>

                    <p className="text-[11px] text-slate-500">
                      Beds
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-lg font-bold text-slate-900">
                      {
                        activeProperty.bathrooms ??
                        "—"
                      }
                    </p>

                    <p className="text-[11px] text-slate-500">
                      Baths
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-lg font-bold text-slate-900">
                      {
                        activeProperty.parking_spaces ??
                        "—"
                      }
                    </p>

                    <p className="text-[11px] text-slate-500">
                      Parking
                    </p>
                  </div>
                </div>

                {activeProperty.id && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/property/${activeProperty.id}`,
                      )
                    }
                    className="mt-4 flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                  >
                    View property
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Negotiation Team
                  </p>

                  <h2 className="mt-1 font-bold text-[#00366c]">
                    Your Team
                  </h2>
                </div>

                <Sparkles className="h-5 w-5 text-[#D4A017]" />
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-white">
                      <User className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {getUserName(user)}
                    </p>

                    <p className="text-xs text-slate-500">
                      Client
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-white">
                    <Bot className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Heritage AI
                    </p>

                    <p className="text-xs text-slate-500">
                      Negotiation assistant
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Analysis Context
                </p>

                <h2 className="mt-1 font-bold text-[#00366c]">
                  Market Signals
                </h2>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-slate-600">
                      Market position
                    </span>

                    <span className="text-sm font-bold text-[#00366c]">
                      {marketProgress}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#00366c] transition-all duration-700"
                      style={{
                        width: `${marketProgress}%`,
                      }}
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    12% above average
                  </p>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-slate-600">
                      Negotiation risk
                    </span>

                    <span className="text-sm font-bold text-amber-600">
                      {riskProgress}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all duration-700"
                      style={{
                        width: `${riskProgress}%`,
                      }}
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    Moderate negotiation exposure
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-400">
                      Days on market
                    </p>

                    <p className="mt-1 text-lg font-bold text-slate-900">
                      34 days
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-400">
                      Confidence
                    </p>

                    <p className="mt-1 text-lg font-bold text-slate-900">
                      High
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <Bell className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#00366c]">
                    Notifications
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {loadingNotifications
                      ? "Checking notifications..."
                      : unreadCount > 0
                        ? `${unreadCount} unread notification${
                            unreadCount ===
                            1
                              ? ""
                              : "s"
                          }`
                        : "You’re all caught up."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={
                        handleNotificationClick
                      }
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#00366c] hover:bg-slate-50"
                    >
                      View notifications
                    </button>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={
                          handleMarkAllNotificationsRead
                        }
                        className="rounded-lg bg-[#00366c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b4d91]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
