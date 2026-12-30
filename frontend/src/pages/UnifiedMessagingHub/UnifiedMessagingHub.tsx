import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  CircleHelp,
  FileSignature,
  Loader2,
  Menu,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import {
  createSupportTicket,
  fetchConversation,
  fetchConversationMessages,
  fetchConversations,
  fetchMessagingUnreadCount,
  fetchMyNotifications,
  fetchMySupportTickets,
  fetchUserProfile,
  markAllNotificationsAsRead,
  markConversationAsRead,
  markNotificationAsRead,
  sendConversationMessage,
  startConversation,
  type Conversation,
  type MessagingCategory,
  type MessagingMessage,
  type Notification,
  type SupportTicket,
  type UserProfile,
} from "../../services/unifiedMessagingHubApi";

interface RentalNegotiation {
  id: string;
  property_id?: string;
  tenant_id?: string;
  landlord_id?: string;
  status?: string;
  agreed_amount?: number;
  currency?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
  };
  tenant?: {
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

interface RentalNegotiationsResponse {
  success?: boolean;
  data?:
    | RentalNegotiation[]
    | {
        data?: RentalNegotiation[];
      };
}

const unwrapRentalNegotiations = (
  response: RentalNegotiationsResponse | RentalNegotiation[],
): RentalNegotiation[] => {
  if (Array.isArray(response)) return response;

  const data = response?.data;

  if (Array.isArray(data)) return data;

  if (data && typeof data === "object" && Array.isArray(data.data)) {
    return data.data;
  }

  return [];
};

const getNegotiationRecipientId = (
  negotiation: RentalNegotiation,
  currentUserId?: string,
): string => {
  if (!currentUserId) return "";

  let recipientId = "";

  if (negotiation.tenant_id === currentUserId) {
    recipientId = negotiation.landlord_id ?? "";
  } else if (negotiation.landlord_id === currentUserId) {
    recipientId = negotiation.tenant_id ?? "";
  }

  if (!recipientId || recipientId === currentUserId) {
    return "";
  }

  return recipientId;
};

type MessageCategory =
  | "All"
  | "Agents"
  | "Legal"
  | "Institutional"
  | "General";

type MessageItem = {
  id: string;
  sender: string;
  role: string;
  time: string;
  category: Exclude<MessageCategory, "All">;
  subject: string;
  preview: string;
  badge: string;
  tone: "error" | "gold" | "blue";
  icon: typeof FileSignature;
  source: "conversation" | "support" | "notification";
  supportTicket?: SupportTicket;
  conversation?: Conversation;
};

const formatTime = (dateString?: string | null) => {
  if (!dateString) return "—";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return dateString;

  const now = new Date();

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return "Yesterday";
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const getArray = <T,>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;

    for (const key of ["data", "items", "results", "tickets"]) {
      if (Array.isArray(record[key])) {
        return record[key] as T[];
      }
    }
  }

  return [];
};

const getApiCategory = (
  category: MessagingCategory,
): Exclude<MessageCategory, "All"> => {
  switch (category) {
    case "agent":
      return "Agents";
    case "legal":
      return "Legal";
    case "institutional":
      return "Institutional";
    default:
      return "General";
  }
};

const getConversationIcon = (category: MessagingCategory) => {
  switch (category) {
    case "agent":
      return BriefcaseBusiness;
    case "legal":
      return FileSignature;
    case "institutional":
      return ShieldCheck;
    default:
      return CircleHelp;
  }
};

const getConversationTone = (
  category: MessagingCategory,
): MessageItem["tone"] => {
  if (category === "legal") return "error";
  if (category === "agent") return "gold";
  return "blue";
};

const conversationToMessage = (
  conversation: Conversation,
): MessageItem => ({
  id: `conversation-${conversation.id}`,
  sender: [
    conversation.participant?.first_name,
    conversation.participant?.last_name,
  ]
    .filter(Boolean)
    .join(" ") || "Conversation participant",
  role: conversation.participant?.role || "User",
  time: formatTime(conversation.last_message_at),
  category: getApiCategory(conversation.category),
  subject: conversation.subject || getApiCategory(conversation.category),
  preview: conversation.last_message?.body || "No messages yet.",
  badge:
    conversation.unread_count > 0
      ? `${conversation.unread_count} unread`
      : "Conversation",
  tone: getConversationTone(conversation.category),
  icon: getConversationIcon(conversation.category),
  source: "conversation",
  conversation,
});

const getSupportCategory = (
  ticket: SupportTicket,
): Exclude<MessageCategory, "All"> => {
  const text =
    `${ticket.issue_title} ${ticket.issue_description}`.toLowerCase();

  if (
    text.includes("legal") ||
    text.includes("compliance") ||
    text.includes("document") ||
    text.includes("verification") ||
    text.includes("kyc")
  ) {
    return "Legal";
  }

  if (
    text.includes("agent") ||
    text.includes("property") ||
    text.includes("inspection") ||
    text.includes("listing")
  ) {
    return "Agents";
  }

  return "Institutional";
};

const getSupportBadge = (status: string) => {
  switch (status.toLowerCase()) {
    case "open":
      return "Open Support";
    case "pending":
      return "Pending";
    case "resolved":
      return "Resolved";
    case "closed":
      return "Closed";
    default:
      return status || "Support";
  }
};

const getSupportTone = (
  status: string,
): MessageItem["tone"] => {
  switch (status.toLowerCase()) {
    case "open":
      return "error";
    case "pending":
      return "gold";
    default:
      return "blue";
  }
};

const supportTicketToMessage = (
  ticket: SupportTicket,
): MessageItem => {
  const category = getSupportCategory(ticket);

  return {
    id: `support-${ticket.id}`,
    sender: "DomyHeritage Support",
    role: "Customer Support",
    time: formatTime(ticket.created_at),
    category,
    subject: ticket.issue_title,
    preview: ticket.issue_description,
    badge: getSupportBadge(ticket.status),
    tone: getSupportTone(ticket.status),
    icon:
      category === "Legal"
        ? FileSignature
        : category === "Agents"
          ? BriefcaseBusiness
          : CircleHelp,
    source: "support",
    supportTicket: ticket,
  };
};

const notificationToMessage = (
  notification: Notification,
): MessageItem => {
  const type = notification.type.toLowerCase();

  let category: Exclude<MessageCategory, "All"> = "Institutional";
  let icon = Bell;
  let tone: MessageItem["tone"] = "blue";
  let badge = notification.is_read ? "Notification" : "Unread";

  if (
    type.includes("legal") ||
    type.includes("verification") ||
    type.includes("kyc")
  ) {
    category = "Legal";
    icon = FileSignature;
    tone = "error";
  } else if (
    type.includes("property") ||
    type.includes("agent") ||
    type.includes("inspection")
  ) {
    category = "Agents";
    icon = BriefcaseBusiness;
    tone = "gold";
  }

  if (type.includes("payment")) badge = "Payment";

  return {
    id: `notification-${notification.id}`,
    sender: "DomyHeritage",
    role: "Platform Notification",
    time: formatTime(notification.created_at),
    category,
    subject: notification.title,
    preview: notification.message,
    badge,
    tone,
    icon,
    source: "notification",
  };
};

const apiCategoryFromFilter = (
  category: MessageCategory,
): MessagingCategory | undefined => {
  switch (category) {
    case "Agents":
      return "agent";
    case "Legal":
      return "legal";
    case "Institutional":
      return "institutional";
    case "General":
      return "general";
    default:
      return undefined;
  }
};

export default function UnifiedMessagingHub() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [activeCategory, setActiveCategory] =
    useState<MessageCategory>("All");
  const [search, setSearch] = useState("");
  const [selectedMessage, setSelectedMessage] =
    useState<MessageItem | null>(null);

  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);
  const [threadMessages, setThreadMessages] =
    useState<MessagingMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messagingUnreadCount, setMessagingUnreadCount] = useState(0);

  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [showDirectComposer, setShowDirectComposer] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startingConversation, setStartingConversation] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDescription, setTicketDescription] = useState("");

  const [recipientId, setRecipientId] = useState("");
  const [rentalNegotiations, setRentalNegotiations] = useState<RentalNegotiation[]>([]);
  const [loadingNegotiations, setLoadingNegotiations] = useState(false);
  const [selectedNegotiationId, setSelectedNegotiationId] = useState("");
  const [newConversationCategory, setNewConversationCategory] =
    useState<MessagingCategory>("general");
  const [newConversationSubject, setNewConversationSubject] = useState("");
  const [initialMessage, setInitialMessage] = useState("");

  const availableNegotiations = useMemo(
    () =>
      rentalNegotiations.filter((negotiation) =>
        Boolean(getNegotiationRecipientId(negotiation, profile?.id)),
      ),
    [rentalNegotiations, profile?.id],
  );

  useEffect(() => {
    let mounted = true;

    const loadRentalNegotiations = async () => {
      setLoadingNegotiations(true);

      try {
        const response = await api<RentalNegotiationsResponse>(
          "/booking/my-negotiations",
        );

        if (mounted) {
          setRentalNegotiations(unwrapRentalNegotiations(response));
        }
      } catch (requestError) {
        console.error("Failed to load rental negotiations:", requestError);

        if (mounted) {
          setRentalNegotiations([]);
        }
      } finally {
        if (mounted) {
          setLoadingNegotiations(false);
        }
      }
    };

    void loadRentalNegotiations();

    return () => {
      mounted = false;
    };
  }, []);

  const [page, setPage] = useState(1);

  const showToast = (message: string) => setToast(message);

  const loadConversations = useCallback(async () => {
    try {
      const response = await fetchConversations({
        category: apiCategoryFromFilter(activeCategory),
        search,
        page: 1,
        limit: 20,
      });

      setConversations(
        getArray<Conversation>(response?.data?.data),
      );
    } catch (requestError) {
      console.error("Failed to load conversations:", requestError);
    }
  }, [activeCategory, search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const results = await Promise.allSettled([
      fetchUserProfile(),
      fetchMyNotifications(),
      fetchMySupportTickets({
        page,
        limit: 10,
        order: "desc",
      }),
      fetchConversations({
        category: apiCategoryFromFilter(activeCategory),
        search,
        page: 1,
        limit: 20,
      }),
      fetchMessagingUnreadCount(),
    ]);

    const [profileResult, notificationResult, supportResult, conversationResult, unreadResult] =
      results;

    if (profileResult.status === "fulfilled") {
      setProfile(profileResult.value?.data ?? null);
    } else {
      console.error("Failed to load user profile:", profileResult.reason);
    }

    if (notificationResult.status === "fulfilled") {
      setNotifications(getArray<Notification>(notificationResult.value));
    } else {
      console.error("Failed to load notifications:", notificationResult.reason);
    }

    if (supportResult.status === "fulfilled") {
      setSupportTickets(
        getArray<SupportTicket>(supportResult.value?.data),
      );
    } else {
      console.error("Failed to load support tickets:", supportResult.reason);
    }

    if (conversationResult.status === "fulfilled") {
      setConversations(
        getArray<Conversation>(conversationResult.value?.data?.data),
      );
    } else {
      console.error("Failed to load conversations:", conversationResult.reason);
    }

    if (unreadResult.status === "fulfilled") {
      setMessagingUnreadCount(
        Number(unreadResult.value?.data?.unread_count ?? 0),
      );
    } else {
      console.error("Failed to load messaging unread count:", unreadResult.reason);
    }

    const hasAnySuccessfulRequest = results.some(
      (result) => result.status === "fulfilled",
    );

    if (!hasAnySuccessfulRequest) {
      setError("Unable to load your messaging data. Please try again.");
    }

    setLoading(false);
  }, [page, activeCategory, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 3500);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void fetchMessagingUnreadCount()
        .then((response) => {
          setMessagingUnreadCount(
            Number(response?.data?.unread_count ?? 0),
          );
        })
        .catch((requestError) => {
          console.error("Unable to refresh messaging unread count:", requestError);
        });
    }, 25000);

    return () => window.clearInterval(interval);
  }, []);

  const supportMessages = useMemo(
    () => supportTickets.map(supportTicketToMessage),
    [supportTickets],
  );

  const notificationMessages = useMemo(
    () => notifications.map(notificationToMessage),
    [notifications],
  );

  const conversationMessages = useMemo(
    () => conversations.map(conversationToMessage),
    [conversations],
  );

  const messages = useMemo(() => {
    const combined = [
      ...conversationMessages,
      ...supportMessages,
      ...notificationMessages,
    ];

    const unique = new Map<string, MessageItem>();

    combined.forEach((message) => unique.set(message.id, message));

    return Array.from(unique.values());
  }, [conversationMessages, supportMessages, notificationMessages]);

  const filteredMessages = messages.filter((message) => {
    if (
      activeCategory !== "All" &&
      message.category !== activeCategory
    ) {
      return false;
    }

    const query = search.trim().toLowerCase();

    if (!query) return true;

    return [
      message.sender,
      message.role,
      message.subject,
      message.preview,
      message.badge,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const urgentCount = notifications.filter(
    (notification) =>
      !notification.is_read &&
      ["urgent", "legal", "verification", "kyc"].some((value) =>
        notification.type.toLowerCase().includes(value),
      ),
  ).length;

  const agentCount = messages.filter(
    (message) => message.category === "Agents",
  ).length;

  const legalCount = messages.filter(
    (message) => message.category === "Legal",
  ).length;

  const handleNotificationClick = async (
    notification: Notification,
  ) => {
    if (notification.is_read) return;

    try {
      await markNotificationAsRead(notification.id);

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item,
        ),
      );

      showToast("Notification marked as read.");
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to mark notification as read."),
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadNotifications === 0) {
      showToast("All notifications are already read.");
      return;
    }

    try {
      await markAllNotificationsAsRead();

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );

      showToast("All notifications marked as read.");
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to mark notifications as read."),
      );
    }
  };

  const handleSubmitTicket = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (
      !profile?.email ||
      !ticketSubject.trim() ||
      !ticketDescription.trim()
    ) {
      showToast("Please enter a subject and message.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await createSupportTicket({
        email: profile.email,
        issue_title: ticketSubject.trim(),
        issue_description: ticketDescription.trim(),
      });

      if (response?.ticket) {
        setSupportTickets((current) => [
          response.ticket,
          ...current,
        ]);
      }

      setTicketSubject("");
      setTicketDescription("");
      setShowComposer(false);
      showToast("Support ticket created successfully.");
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to create support ticket."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openConversation = async (conversation: Conversation) => {
    setSelectedMessage(null);
    setSelectedConversation(conversation);
    setThreadMessages([]);
    setOlderCursor(null);
    setThreadError(null);
    setThreadLoading(true);

    try {
      const [headerResponse, messagesResponse] = await Promise.all([
        fetchConversation(conversation.id),
        fetchConversationMessages(conversation.id, { limit: 30 }),
      ]);

      const latestConversation =
        headerResponse?.data ?? conversation;

      setSelectedConversation(latestConversation);

      setThreadMessages(
        getArray<MessagingMessage>(messagesResponse?.data?.data),
      );

      setOlderCursor(
        messagesResponse?.data?.next_cursor ?? null,
      );

      await markConversationAsRead(conversation.id);

      setConversations((current) =>
        current.map((item) =>
          item.id === conversation.id
            ? { ...item, unread_count: 0 }
            : item,
        ),
      );

      setMessagingUnreadCount((current) => Math.max(0, current - conversation.unread_count));
    } catch (requestError) {
      setThreadError(
        getErrorMessage(requestError, "Unable to load this conversation."),
      );
    } finally {
      setThreadLoading(false);
    }
  };

  const refreshThreadMessages = useCallback(async (conversationId: string) => {
    try {
      const response = await fetchConversationMessages(
        conversationId,
        { limit: 30 },
      );

      const incoming = getArray<MessagingMessage>(
        response?.data?.data,
      );

      setThreadMessages((current) => {
        const existingIds = new Set(current.map((message) => message.id));
        const additions = incoming.filter(
          (message) => !existingIds.has(message.id),
        );

        return additions.length
          ? [...current, ...additions].sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime(),
            )
          : current;
      });
    } catch (requestError) {
      console.error("Unable to refresh conversation messages:", requestError);
    }
  }, []);

  useEffect(() => {
    if (!selectedConversation?.id) return;

    const conversationId = selectedConversation.id;

    const interval = window.setInterval(() => {
      void refreshThreadMessages(conversationId);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [selectedConversation?.id, refreshThreadMessages]);

  const handleLoadOlderMessages = async () => {
    if (!selectedConversation || !olderCursor || loadingOlder) return;

    setLoadingOlder(true);

    try {
      const response = await fetchConversationMessages(
        selectedConversation.id,
        {
          limit: 30,
          before: olderCursor,
        },
      );

      const older = getArray<MessagingMessage>(
        response?.data?.data,
      );

      setThreadMessages((current) => {
        const existingIds = new Set(current.map((message) => message.id));

        return [
          ...older.filter((message) => !existingIds.has(message.id)),
          ...current,
        ];
      });

      setOlderCursor(response?.data?.next_cursor ?? null);
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to load older messages."),
      );
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSendMessage = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!selectedConversation || !messageDraft.trim() || sendingMessage) {
      return;
    }

    setSendingMessage(true);

    try {
      const response = await sendConversationMessage(
        selectedConversation.id,
        { body: messageDraft.trim() },
      );

      const sentMessage = response?.data?.data;

      if (sentMessage) {
        setThreadMessages((current) => {
          if (current.some((item) => item.id === sentMessage.id)) {
            return current;
          }

          return [...current, sentMessage];
        });
      }

      setMessageDraft("");
      await loadConversations();
      showToast("Message sent.");
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to send your message."),
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const handleStartConversation = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!recipientId.trim()) {
      showToast("Enter the recipient's user ID.");
      return;
    }

    setStartingConversation(true);

    try {
      const payload = {
        recipient_id: recipientId.trim(),
        category: newConversationCategory,
        ...(newConversationSubject.trim()
          ? { subject: newConversationSubject.trim() }
          : {}),
        ...(initialMessage.trim()
          ? { message: initialMessage.trim() }
          : {}),
      };

      const response = await startConversation(payload);
      const conversation = response?.data?.conversation;

      if (!conversation?.id) {
        throw new Error("The API did not return a conversation.");
      }

      setShowDirectComposer(false);
      setRecipientId("");
      setSelectedNegotiationId("");
      setNewConversationSubject("");
      setInitialMessage("");
      setNewConversationCategory("general");

      await loadConversations();
      await openConversation(conversation);

      showToast("Conversation opened successfully.");
    } catch (requestError) {
      showToast(
        getErrorMessage(requestError, "Unable to start this conversation."),
      );
    } finally {
      setStartingConversation(false);
    }
  };

  const openMessage = async (message: MessageItem) => {
    if (message.source === "conversation" && message.conversation) {
      await openConversation(message.conversation);
      return;
    }

    setSelectedMessage(message);

    if (message.source === "notification") {
      const notificationId = message.id.replace("notification-", "");

      const notification = notifications.find(
        (item) => item.id === notificationId,
      );

      if (notification && !notification.is_read) {
        await handleNotificationClick(notification);
      }
    }
  };

  const getToneClasses = (tone: MessageItem["tone"]) => {
    if (tone === "error") {
      return {
        icon: "bg-red-50 text-red-600",
        badge: "bg-red-50 text-red-700 border-red-100",
      };
    }

    if (tone === "gold") {
      return {
        icon: "bg-amber-50 text-amber-700",
        badge: "bg-amber-50 text-amber-800 border-amber-100",
      };
    }

    return {
      icon: "bg-blue-50 text-[#00366c]",
      badge: "bg-blue-50 text-[#00366c] border-blue-100",
    };
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMobileMenu((current) => !current)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <Link
              to="/dashboard"
              className="text-lg font-bold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotifications((current) => !current)}
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={20} />

              {unreadNotifications + messagingUnreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {unreadNotifications + messagingUnreadCount > 9
                    ? "9+"
                    : unreadNotifications + messagingUnreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100"
            >
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-sm font-bold text-white">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={`${profile.first_name} ${profile.last_name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  profile?.first_name?.charAt(0).toUpperCase() || "U"
                )}
              </div>

              <span className="hidden max-w-32 truncate text-sm font-semibold text-slate-700 sm:block">
                {profile
                  ? `${profile.first_name} ${profile.last_name}`
                  : "Account"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {showMobileMenu && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setShowMobileMenu(false)}
            className="absolute inset-0 bg-slate-900/30"
          />

          <aside className="relative h-full w-72 bg-white p-5 shadow-xl">
            <div className="mb-8 flex items-center justify-between">
              <span className="font-bold text-[#00366c]">DomyHeritage</span>

              <button
                type="button"
                onClick={() => setShowMobileMenu(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="space-y-2">
              {[
                ["/dashboard", "Dashboard"],
                ["/investment", "Investment"],
                ["/ai-governance-system-rules", "Governance"],
                ["/security", "Security"],
                ["/help", "Help"],
              ].map(([path, label]) => (
                <Link
                  key={path}
                  to={path}
                  onClick={() => setShowMobileMenu(false)}
                  className="block rounded-xl px-4 py-3 text-sm font-medium hover:bg-slate-50"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {showNotifications && (
        <div className="fixed right-4 top-20 z-40 w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-[#00366c]">Notifications</h3>
              <p className="text-xs text-slate-500">
                {unreadNotifications} unread notifications · {messagingUnreadCount} unread messages
              </p>
            </div>

            <button
              type="button"
              onClick={handleMarkAllNotificationsRead}
              className="text-xs font-semibold text-[#00366c] hover:underline"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                No notifications found.
              </p>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => void handleNotificationClick(notification)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    notification.is_read
                      ? "border-slate-100 bg-white"
                      : "border-blue-100 bg-blue-50/50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Bell
                      size={17}
                      className="mt-0.5 shrink-0 text-[#00366c]"
                    />

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {notification.title}
                      </p>

                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {notification.message}
                      </p>

                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatTime(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-4 pb-12 pt-24 sm:px-6">
        <div className="mb-6 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50"
            aria-label="Go back"
          >
            <ArrowLeft size={19} />
          </button>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0b4d91]">
              Communication
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Unified Messaging Hub
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Conversations, notifications and support requests in one place.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />

            <div className="flex-1">
              <p className="font-semibold">Unable to load live data</p>
              <p className="mt-1">{error}</p>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-700 shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total</p>
            <p className="mt-1 text-2xl font-bold text-[#00366c]">
              {messages.length.toString().padStart(2, "0")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Urgent</p>
            <p className="mt-1 text-2xl font-bold text-red-600">
              {urgentCount.toString().padStart(2, "0")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Agents</p>
            <p className="mt-1 text-2xl font-bold text-[#D4A017]">
              {agentCount.toString().padStart(2, "0")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Legal</p>
            <p className="mt-1 text-2xl font-bold text-[#00366c]">
              {legalCount.toString().padStart(2, "0")}
            </p>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search conversations and messages..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-[#0b4d91] focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  "All",
                  "Agents",
                  "Legal",
                  "Institutional",
                  "General",
                ] as MessageCategory[]
              ).map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    activeCategory === category
                      ? "bg-[#00366c] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-[#00366c]">
              Direct messaging &amp; support
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Message another user directly or create a support request.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowDirectComposer(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              <Send size={17} />
              New Conversation
            </button>

            <button
              type="button"
              onClick={() => setShowComposer(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
            >
              <CircleHelp size={17} />
              Support Ticket
            </button>
          </div>
        </section>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
              <Loader2 size={20} className="animate-spin" />
              Loading your conversations...
            </div>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <CircleHelp size={32} className="mx-auto text-slate-300" />

            <h3 className="mt-3 font-bold text-[#00366c]">
              No conversations found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Start a conversation or try another category or search term.
            </p>
          </div>
        ) : (
          <section className="space-y-3">
            {filteredMessages.map((message) => {
              const Icon = message.icon;
              const tone = getToneClasses(message.tone);

              return (
                <button
                  key={message.id}
                  type="button"
                  onClick={() => void openMessage(message)}
                  className="group w-full rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md sm:p-5"
                >
                  <div className="flex gap-4">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
                    >
                      <Icon size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-slate-800">
                              {message.sender}
                            </h3>

                            <span className="text-xs text-slate-400">
                              {message.role}
                            </span>
                          </div>

                          <p className="mt-1 font-semibold text-[#00366c]">
                            {message.subject}
                          </p>
                        </div>

                        <span className="shrink-0 text-xs text-slate-400">
                          {message.time}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                        {message.preview}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone.badge}`}
                        >
                          {message.badge}
                        </span>

                        {message.source === "support" && (
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                            Support Ticket
                          </span>
                        )}

                        {message.source === "conversation" && (
                          <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#00366c]">
                            Direct Conversation
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {supportTickets.length > 0 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="text-sm text-slate-500">Page {page}</span>

            <button
              type="button"
              disabled={supportTickets.length < 10}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>

      {showDirectComposer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  New Conversation
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Start a direct conversation with another DomyHeritage user.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDirectComposer(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleStartConversation} className="space-y-4">
                            <div className="space-y-3">
                <div>
                  <label
                    htmlFor="negotiation-recipient"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Start from a Rent Negotiation
                  </label>

                  <select
                    id="negotiation-recipient"
                    value={selectedNegotiationId}
                    disabled={loadingNegotiations || availableNegotiations.length === 0}
                    onChange={(event) => {
                      const negotiationId = event.target.value;
                      setSelectedNegotiationId(negotiationId);

                      const negotiation = rentalNegotiations.find(
                        (item) => item.id === negotiationId,
                      );

                      setRecipientId(
                        negotiation
                          ? getNegotiationRecipientId(negotiation, profile?.id)
                          : "",
                      );
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#0b4d91] disabled:cursor-not-allowed disabled:bg-slate-50"
                  >
                    <option value="">
                      {loadingNegotiations
                        ? "Loading your rent negotiations..."
                        : availableNegotiations.length > 0
                          ? "Select a rent negotiation"
                          : "No available rent negotiations"}
                    </option>

                    {availableNegotiations.map((negotiation) => {
                      const propertyName =
                        negotiation.property?.property_title ||
                        negotiation.property?.title ||
                        negotiation.property?.address ||
                        negotiation.property?.city ||
                        "Rental property";

                      const participantName =
                        negotiation.tenant_id === profile?.id
                          ? "Landlord"
                          : negotiation.tenant
                            ? `${negotiation.tenant.first_name || ""} ${negotiation.tenant.last_name || ""}`.trim() || "Tenant"
                            : "Tenant";

                      return (
                        <option key={negotiation.id} value={negotiation.id}>
                          {propertyName} — {participantName} — {negotiation.status || "Negotiation"}
                        </option>
                      );
                    })}
                  </select>

                  {loadingNegotiations ? (
                    <p className="mt-1.5 text-xs text-slate-400">
                      Loading your rent negotiations...
                    </p>
                  ) : availableNegotiations.length === 0 ? (
                    <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <p className="text-sm font-semibold text-amber-900">
                        No rent negotiations found.
                      </p>
                      <p className="mt-1 text-xs leading-5 text-amber-800">
                        Start a rent negotiation from a rental property to
                        begin a conversation with the landlord or tenant.
                        Once a negotiation exists, you can select it here.
                      </p>
                      <Link
                        to="/explore-properties"
                        className="mt-2 inline-flex text-sm font-semibold text-[#00366c] underline"
                      >
                        Explore rental properties
                      </Link>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-400">
                      Select a negotiation to automatically identify the
                      other participant.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs font-medium text-slate-400">
                    OR ENTER UUID MANUALLY
                  </span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <div>
                  <label
                    htmlFor="recipient-id"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Recipient User ID
                  </label>

                  <input
                    id="recipient-id"
                    value={recipientId}
                    onChange={(event) => {
                      setRecipientId(event.target.value);
                      setSelectedNegotiationId("");
                    }}
                    placeholder="Enter the recipient's UUID"
                    className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                    required
                  />

                  <p className="mt-1 text-xs text-slate-400">
                    Selecting a rent negotiation fills this field
                    automatically. You can also enter a UUID manually.
                  </p>
                </div>
              </div>

<div>
                <label
                  htmlFor="conversation-category"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Category
                </label>

                <select
                  id="conversation-category"
                  value={newConversationCategory}
                  onChange={(event) =>
                    setNewConversationCategory(
                      event.target.value as MessagingCategory,
                    )
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#0b4d91]"
                >
                  <option value="general">General</option>
                  <option value="agent">Agent</option>
                  <option value="legal">Legal</option>
                  <option value="institutional">Institutional</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="conversation-subject"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Subject (optional)
                </label>

                <input
                  id="conversation-subject"
                  value={newConversationSubject}
                  onChange={(event) =>
                    setNewConversationSubject(event.target.value)
                  }
                  placeholder="Conversation subject"
                  className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-[#0b4d91]"
                />
              </div>

              <div>
                <label
                  htmlFor="initial-message"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  First Message (optional)
                </label>

                <textarea
                  id="initial-message"
                  value={initialMessage}
                  onChange={(event) => setInitialMessage(event.target.value)}
                  rows={4}
                  placeholder="Write your first message..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0b4d91]"
                />
              </div>

              <button
                type="submit"
                disabled={startingConversation}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:opacity-60"
              >
                {startingConversation ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Opening...
                  </>
                ) : (
                  <>
                    <Send size={17} />
                    Start Conversation
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {showComposer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  New Support Message
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  This creates a support ticket on your account.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitTicket} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email
                </label>

                <input
                  value={profile?.email || ""}
                  readOnly
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ticket-subject"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Subject
                </label>

                <input
                  id="ticket-subject"
                  value={ticketSubject}
                  onChange={(event) => setTicketSubject(event.target.value)}
                  placeholder="What do you need help with?"
                  className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-[#0b4d91]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="ticket-description"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Message
                </label>

                <textarea
                  id="ticket-description"
                  value={ticketDescription}
                  onChange={(event) =>
                    setTicketDescription(event.target.value)
                  }
                  placeholder="Describe the issue or request..."
                  rows={6}
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0b4d91]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send size={17} />
                    Create Support Ticket
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedConversation && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-3xl sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-50 text-[#00366c]">
                  {selectedConversation.participant?.avatar ? (
                    <img
                      src={selectedConversation.participant.avatar}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <CircleHelp size={20} />
                  )}
                </div>

                <div className="min-w-0">
                  <h2 className="truncate font-bold text-[#00366c]">
                    {[
                      selectedConversation.participant?.first_name,
                      selectedConversation.participant?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") || "Conversation"}
                  </h2>

                  <p className="text-xs capitalize text-slate-500">
                    {selectedConversation.participant?.role || "User"} ·{" "}
                    {selectedConversation.category}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedConversation(null)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close conversation"
              >
                <X size={20} />
              </button>
            </div>

            {selectedConversation.subject && (
              <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
                <p className="text-sm font-semibold text-slate-700">
                  {selectedConversation.subject}
                </p>
                {selectedConversation.reference && (
                  <p className="mt-1 text-xs text-slate-400">
                    Reference: {selectedConversation.reference}
                  </p>
                )}
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#f7f9fc] p-4 sm:p-5">
              {olderCursor && (
                <div className="text-center">
                  <button
                    type="button"
                    disabled={loadingOlder}
                    onClick={() => void handleLoadOlderMessages()}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#00366c] disabled:opacity-50"
                  >
                    {loadingOlder ? "Loading..." : "Load older messages"}
                  </button>
                </div>
              )}

              {threadLoading ? (
                <div className="flex min-h-48 items-center justify-center text-sm text-[#00366c]">
                  <Loader2 size={20} className="mr-2 animate-spin" />
                  Loading conversation...
                </div>
              ) : threadError ? (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                  {threadError}
                </div>
              ) : threadMessages.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No messages in this conversation yet. Send the first message.
                </div>
              ) : (
                threadMessages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.is_mine ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                        message.is_mine
                          ? "rounded-br-md bg-[#00366c] text-white"
                          : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      {message.body && (
                        <p className="whitespace-pre-wrap text-sm leading-6">
                          {message.body}
                        </p>
                      )}

                      {message.attachments?.map((attachment, index) => (
                        <a
                          key={`${attachment.url}-${index}`}
                          href={attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-2 block break-all text-xs underline ${
                            message.is_mine ? "text-blue-100" : "text-[#00366c]"
                          }`}
                        >
                          {attachment.name || "Open attachment"}
                        </a>
                      ))}

                      <p
                        className={`mt-2 text-right text-[10px] ${
                          message.is_mine ? "text-blue-100" : "text-slate-400"
                        }`}
                      >
                        {formatTime(message.created_at)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:p-4"
            >
              <textarea
                value={messageDraft}
                onChange={(event) => setMessageDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={2}
                placeholder="Write a message..."
                className="max-h-32 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0b4d91]"
              />

              <button
                type="submit"
                disabled={sendingMessage || !messageDraft.trim()}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                {sendingMessage ? (
                  <Loader2 size={19} className="animate-spin" />
                ) : (
                  <Send size={19} />
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    getToneClasses(selectedMessage.tone).icon
                  }`}
                >
                  <selectedMessage.icon size={20} />
                </div>

                <div className="min-w-0">
                  <h2 className="font-bold text-[#00366c]">
                    {selectedMessage.subject}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {selectedMessage.sender} · {selectedMessage.role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-50 p-4">
              <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                {selectedMessage.preview}
              </p>
            </div>

            {selectedMessage.supportTicket && (
              <div className="mt-5 rounded-2xl border border-slate-200 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Ticket ID</p>
                    <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                      {selectedMessage.supportTicket.id}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-400">Status</p>
                    <p className="mt-1 text-sm font-semibold capitalize text-slate-700">
                      {selectedMessage.supportTicket.status}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-400">Created</p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatTime(selectedMessage.supportTicket.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-400">Updated</p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatTime(selectedMessage.supportTicket.updated_at)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>

              {selectedMessage.source === "support" && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMessage(null);
                    setShowComposer(true);
                  }}
                  className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Create Another Request
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] flex w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl">
          <CheckCircle2 size={19} className="shrink-0 text-[#0b4d91]" />
          <p className="text-sm font-medium text-slate-700">{toast}</p>
        </div>
      )}
    </div>
  );
}
