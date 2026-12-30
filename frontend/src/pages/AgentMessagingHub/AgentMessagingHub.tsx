import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  Bell,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Edit3,
  Filter,
  Handshake,
  Menu,
  MoreVertical,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";
import {
  fetchConversations,
  fetchConversationMessages,
  markConversationAsRead,
  startConversation,
  sendConversationMessage,
  type Conversation,
  type MessagingMessage,
} from "../../services/unifiedMessagingHubApi";

type Category = "All" | "Negotiations" | "Support" | "Unread";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
};

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at?: string;
};

type SupportTicket = {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type SupportResponse = {
  data?: SupportTicket[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type UserResponse = {
  success?: boolean;
  data?: UserProfile;
};

type TicketResponse = {
  message?: string;
  ticket?: SupportTicket;
};

function formatDate(dateString: string) {
  if (!dateString) return "";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60 * 1000) return "Just now";
  if (diff < 60 * 60 * 1000) {
    return `${Math.floor(diff / (60 * 1000))}m`;
  }

  if (diff < 24 * 60 * 60 * 1000) {
    return `${Math.floor(diff / (60 * 60 * 1000))}h`;
  }

  if (diff < 7 * 24 * 60 * 60 * 1000) {
    return `${Math.floor(diff / (24 * 60 * 60 * 1000))}d`;
  }

  return date.toLocaleDateString();
}

function getInitials(profile?: UserProfile | null) {
  const first = profile?.first_name?.charAt(0) ?? "";
  const last = profile?.last_name?.charAt(0) ?? "";

  const initials = `${first}${last}`.trim();

  return initials || "DP";
}

function getFullName(profile?: UserProfile | null) {
  const name = `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim();

  return name || "Agent";
}

function getTicketCategory(ticket: SupportTicket): Category {
  const text =
    `${ticket.issue_title} ${ticket.issue_description}`.toLowerCase();

  if (
    text.includes("negotiat") ||
    text.includes("offer") ||
    text.includes("deal")
  ) {
    return "Negotiations";
  }

  return "Support";
}

function getStatusLabel(status: string) {
  const normalized = status.toLowerCase();

  if (normalized === "open") return "Open";
  if (normalized === "closed") return "Closed";
  if (normalized === "resolved") return "Resolved";
  if (normalized === "pending") return "Pending";

  return status || "Open";
}

export default function AgentMessagingHub() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const [loading, setLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [error, setError] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedThread, setSelectedThread] =
    useState<SupportTicket | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);

  const [starredTickets, setStarredTickets] = useState<string[]>([]);

  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendSuccess, setSendSuccess] = useState("");

  const [markingNotifications, setMarkingNotifications] = useState(false);

  // Direct messaging state. Kept separate from support tickets.
  const [directConversations, setDirectConversations] = useState<Conversation[]>([]);
  const [directLoading, setDirectLoading] = useState(true);
  const [directError, setDirectError] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [directMessages, setDirectMessages] = useState<MessagingMessage[]>([]);
  const [directMessagesLoading, setDirectMessagesLoading] = useState(false);
  const [directComposeOpen, setDirectComposeOpen] = useState(false);
  const [directRecipientId, setDirectRecipientId] = useState("");
  const [directSubject, setDirectSubject] = useState("");
  const [directMessageDraft, setDirectMessageDraft] = useState("");
  const [directSending, setDirectSending] = useState(false);
  const [directSendError, setDirectSendError] = useState("");

  const loadProfile = async () => {
    try {
      const response = (await api("/user/fetch-user")) as UserResponse;

      if (response?.data) {
        setProfile(response.data);
      }
    } catch (err) {
      console.error("Failed to load user profile:", err);
    }
  };

  const loadNotifications = async () => {
    try {
      const response = (await api(
        "/notification/my-notifications",
      )) as NotificationItem[];

      if (Array.isArray(response)) {
        setNotifications(response);
        return;
      }

      if (
        response &&
        typeof response === "object" &&
        "data" in response &&
        Array.isArray(
          (response as unknown as { data?: NotificationItem[] }).data,
        )
      ) {
        setNotifications(
          (response as unknown as { data: NotificationItem[] }).data,
        );
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  };

  const loadTickets = async () => {
    setTicketsLoading(true);

    try {
      const response = (await api(
        "/support/my-support?page=1&limit=50&order=desc",
      )) as SupportResponse;

      if (Array.isArray(response?.data)) {
        setTickets(response.data);
      } else {
        setTickets([]);
      }

      setError("");
    } catch (err) {
      console.error("Failed to load support tickets:", err);
      setError("Unable to load your conversations.");
    } finally {
      setTicketsLoading(false);
    }
  };

  const loadDirectConversations = async () => {
    setDirectLoading(true);
    setDirectError("");

    try {
      const response = await fetchConversations({
        category: "agent",
        page: 1,
        limit: 50,
      });

      setDirectConversations(
        Array.isArray(response?.data?.data) ? response.data.data : [],
      );
    } catch (err) {
      console.error("Failed to load direct messages:", err);
      setDirectError("Unable to load direct messages. Please try again.");
    } finally {
      setDirectLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      setLoading(true);

      await Promise.all([
        loadProfile(),
        loadNotifications(),
        loadTickets(),
        loadDirectConversations(),
      ]);

      if (mounted) {
        setLoading(false);
      }
    };

    void loadData();

    return () => {
      mounted = false;
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const filteredTickets = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch =
        !query ||
        ticket.issue_title.toLowerCase().includes(query) ||
        ticket.issue_description.toLowerCase().includes(query) ||
        ticket.email.toLowerCase().includes(query) ||
        ticket.status.toLowerCase().includes(query);

      const category = getTicketCategory(ticket);

      const matchesCategory =
        activeCategory === "All" ||
        (activeCategory === "Unread" &&
          ticket.status.toLowerCase() !== "closed") ||
        category === activeCategory;

      const matchesStarred =
        !starredOnly || starredTickets.includes(ticket.id);

      return matchesSearch && matchesCategory && matchesStarred;
    });
  }, [
    tickets,
    searchTerm,
    activeCategory,
    starredOnly,
    starredTickets,
  ]);

  const filteredDirectConversations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) return directConversations;

    return directConversations.filter((conversation) => {
      const participantName =
        `${conversation.participant?.first_name ?? ""} ${conversation.participant?.last_name ?? ""}`;

      return (
        participantName.toLowerCase().includes(query) ||
        (conversation.subject ?? "").toLowerCase().includes(query) ||
        (conversation.last_message?.body ?? "").toLowerCase().includes(query)
      );
    });
  }, [directConversations, searchTerm]);

  const toggleStar = (ticketId: string) => {
    setStarredTickets((current) =>
      current.includes(ticketId)
        ? current.filter((id) => id !== ticketId)
        : [...current, ticketId],
    );
  };

  const markAllNotificationsRead = async () => {
    if (unreadCount === 0 || markingNotifications) return;

    setMarkingNotifications(true);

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
    } catch (err) {
      console.error("Failed to mark notifications as read:", err);
    } finally {
      setMarkingNotifications(false);
    }
  };

  const openCompose = () => {
    setSendError("");
    setSendSuccess("");
    setRecipient(profile?.email ?? "");
    setSubject("");
    setMessage("");
    setComposeOpen(true);
  };

  const closeCompose = () => {
    if (sending) return;

    setComposeOpen(false);
    setSendError("");
    setSendSuccess("");
  };

  const submitTicket = async () => {
    const email = recipient.trim();
    const title = subject.trim();
    const description = message.trim();

    if (!email || !title || !description) {
      setSendError("Email, subject, and message are required.");
      return;
    }

    setSending(true);
    setSendError("");
    setSendSuccess("");

    try {
      const response = (await api("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email,
          issue_title: title,
          issue_description: description,
        }),
      })) as TicketResponse;

      if (response?.ticket) {
        setTickets((current) => [response.ticket as SupportTicket, ...current]);
      } else {
        await loadTickets();
      }

      setSendSuccess("Support ticket created successfully.");

      setRecipient(profile?.email ?? "");
      setSubject("");
      setMessage("");

      window.setTimeout(() => {
        setComposeOpen(false);
        setSendSuccess("");
      }, 800);
    } catch (err) {
      console.error("Failed to create support ticket:", err);
      setSendError("Unable to create the support ticket. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const openTicket = (ticket: SupportTicket) => {
    setSelectedThread(ticket);
    setMenuOpen(false);
  };

  const closeTicket = () => {
    setSelectedThread(null);
  };

  const openDirectConversation = async (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setDirectMessages([]);
    setDirectMessagesLoading(true);
    setDirectError("");

    try {
      const response = await fetchConversationMessages(conversation.id, {
        limit: 50,
      });

      setDirectMessages(
        Array.isArray(response?.data?.data) ? response.data.data : [],
      );

      await markConversationAsRead(conversation.id);

      setDirectConversations((current) =>
        current.map((item) =>
          item.id === conversation.id
            ? { ...item, unread_count: 0 }
            : item,
        ),
      );
    } catch (err) {
      console.error("Failed to open direct conversation:", err);
      setDirectError("Unable to load this conversation. Please try again.");
    } finally {
      setDirectMessagesLoading(false);
    }
  };

  const closeDirectConversation = () => {
    setSelectedConversation(null);
    setDirectMessages([]);
    setDirectError("");
  };

  const handleStartDirectConversation = async () => {
    const recipientId = directRecipientId.trim();
    const body = directMessageDraft.trim();

    if (!recipientId || !body) {
      setDirectSendError("Recipient user ID and message are required.");
      return;
    }

    setDirectSending(true);
    setDirectSendError("");

    try {
      const response = await startConversation({
        recipient_id: recipientId,
        category: "agent",
        subject: directSubject.trim() || undefined,
        message: body,
      });

      const conversation = response?.data?.conversation;

      if (!conversation?.id) {
        throw new Error("The server did not return a conversation.");
      }

      setDirectComposeOpen(false);
      setDirectRecipientId("");
      setDirectSubject("");
      setDirectMessageDraft("");

      await loadDirectConversations();
      await openDirectConversation(conversation);
    } catch (err) {
      console.error("Failed to start direct conversation:", err);
      setDirectSendError(
        "Unable to start this conversation. Check the recipient user ID and try again.",
      );
    } finally {
      setDirectSending(false);
    }
  };

  const handleSendDirectMessage = async () => {
    const conversationId = selectedConversation?.id;
    const body = directMessageDraft.trim();

    if (!conversationId || !body || directSending) return;

    setDirectSending(true);
    setDirectSendError("");

    try {
      const response = await sendConversationMessage(conversationId, {
        body,
      });

      const sentMessage = response?.data?.data;

      if (!sentMessage?.id) {
        throw new Error("The server did not return the sent message.");
      }

      setDirectMessages((current) => [...current, sentMessage]);
      setDirectMessageDraft("");

      setDirectConversations((current) =>
        current.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                last_message: {
                  id: sentMessage.id,
                  conversation_id: sentMessage.conversation_id,
                  sender_id: sentMessage.sender_id,
                  body: sentMessage.body,
                  attachments: sentMessage.attachments,
                  created_at: sentMessage.created_at,
                  is_mine: sentMessage.is_mine,
                },
                last_message_at: sentMessage.created_at,
                unread_count: 0,
              }
            : item,
        ),
      );
    } catch (err) {
      console.error("Failed to send direct message:", err);
      setDirectSendError("Unable to send your message. Please try again.");
    } finally {
      setDirectSending(false);
    }
  };

  const navItems = [
    {
      label: "Active Chats",
      icon: Users,
      onClick: () => {
        setActiveCategory("All");
        setStarredOnly(false);
      },
    },
    {
      label: "Archive",
      icon: Archive,
      onClick: () => {
        setActiveCategory("All");
        setSearchTerm("closed");
        setStarredOnly(false);
      },
    },
    {
      label: "Starred",
      icon: Star,
      onClick: () => {
        setStarredOnly((current) => !current);
      },
    },
    {
      label: "Team Hub",
      icon: Handshake,
      onClick: () => {
        setActiveCategory("Negotiations");
        setStarredOnly(false);
      },
    },
    {
      label: "Help Center",
      icon: CircleHelp,
      onClick: () => {
        setActiveCategory("Support");
        setStarredOnly(false);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((current) => !current)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open menu"
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-sm font-bold text-white">
              DH
            </div>

            <div className="hidden sm:block">
              <p className="text-sm font-bold text-[#00366c]">
                EstateComm Hub
              </p>
              <p className="text-xs text-slate-500">
                Agent Messaging Hub
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void markAllNotificationsRead();
              }}
              className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
              title={
                unreadCount > 0
                  ? "Mark all notifications as read"
                  : "Notifications"
              }
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4A017] px-1 text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
              aria-label="Settings"
            >
              <Settings size={20} />
            </button>

            <div className="ml-1 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-xs font-bold text-white">
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={getFullName(profile)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </div>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-30 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-900/30"
            onClick={() => setMenuOpen(false)}
          />

          <aside className="relative z-40 h-full w-[280px] bg-white p-5 shadow-xl">
            <div className="mb-7 flex items-center justify-between">
              <div>
                <p className="font-bold text-[#00366c]">Prestige Agent Portal</p>
                <p className="text-xs text-slate-500">
                  Verified Heritage Partner
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl p-2 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.onClick();
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <div className="mx-auto flex max-w-[1280px]">
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-7 md:block">
          <div className="mb-7 px-3">
            <p className="font-bold text-[#00366c]">Prestige Agent Portal</p>
            <p className="mt-1 text-xs text-slate-500">
              Verified Heritage Partner
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.label === "Starred"
                  ? starredOnly
                  : item.label === "Active Chats" &&
                    activeCategory === "All" &&
                    !starredOnly &&
                    !searchTerm;

              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${
                    active
                      ? "bg-[#00366c] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
                  }`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-10 rounded-2xl bg-[#f7f9fc] p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-bold text-slate-700">
                Agent Status
              </span>
            </div>

            <p className="text-xs leading-5 text-slate-500">
              {profile?.status
                ? `Account status: ${profile.status}`
                : "Available for support conversations"}
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-5 flex items-center gap-2 text-xs text-slate-500">
            <Link to="/" className="hover:text-[#00366c]">
              Home
            </Link>
            <ChevronRight size={14} />
            <span>Agent Messaging Hub</span>
          </div>

          <div className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                  Agent Workspace
                </span>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  {unreadCount} unread
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Agent Messaging Hub
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Manage support conversations and communicate with the DomyHeritage
                support team.
              </p>
            </div>

            <button
              type="button"
              onClick={openCompose}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91]"
            >
              <Edit3 size={17} />
              New Conversation
            </button>
          </div>

          {error && (
            <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => void loadTickets()}
                className="font-bold underline"
              >
                Retry
              </button>
            </div>
          )}

          <section className="mb-6 overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Direct Messages
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Private conversations with other DomyHeritage users.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setDirectSendError("");
                setDirectRecipientId("");
                setDirectSubject("");
                setDirectMessageDraft("");
                setDirectComposeOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              <Edit3 size={17} />
              New Message
            </button>
          </div>

          {directError && (
            <div className="flex items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{directError}</span>
              <button
                type="button"
                onClick={() => void loadDirectConversations()}
                className="shrink-0 font-bold underline"
              >
                Retry
              </button>
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {directLoading ? (
              <div className="p-8 text-center">
                <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-[#00366c]" />
                <p className="text-sm text-slate-500">
                  Loading direct messages...
                </p>
              </div>
            ) : filteredDirectConversations.length === 0 ? (
              <div className="p-8 text-center">
                <Users size={25} className="mx-auto mb-3 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  No direct messages yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Start a private conversation with another user.
                </p>
              </div>
            ) : (
              filteredDirectConversations.map((conversation) => {
                const participant = conversation.participant;
                const participantName =
                  `${participant?.first_name ?? ""} ${participant?.last_name ?? ""}`.trim() ||
                  "DomyHeritage User";

                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => void openDirectConversation(conversation)}
                    className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-slate-50 sm:p-5"
                  >
                    {participant?.avatar ? (
                      <img
                        src={participant.avatar}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-sm font-bold text-[#00366c]">
                        {participantName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {participantName}
                        </p>
                        <span className="shrink-0 text-xs text-slate-400">
                          {formatDate(
                            conversation.last_message_at ||
                              conversation.last_message?.created_at ||
                              "",
                          )}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs font-medium text-slate-500">
                        {conversation.subject || "Private conversation"}
                      </p>

                      <p className="mt-1 truncate text-sm text-slate-600">
                        {conversation.last_message?.is_mine ? "You: " : ""}
                        {conversation.last_message?.body || "No messages yet"}
                      </p>
                    </div>

                    {conversation.unread_count > 0 && (
                      <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[#00366c] px-2 text-xs font-bold text-white">
                        {conversation.unread_count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative min-w-0 flex-1 lg:max-w-xl">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search conversations..."
                    className="w-full rounded-xl border border-slate-200 bg-[#f7f9fc] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                  />
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setFilterOpen((current) => !current)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
                  >
                    <Filter size={17} />
                    Filter
                  </button>

                  {filterOpen && (
                    <div className="absolute right-0 top-full z-20 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setStarredOnly(false);
                          setFilterOpen(false);
                        }}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                          !starredOnly
                            ? "bg-[#00366c]/10 font-bold text-[#00366c]"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        All conversations
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStarredOnly(true);
                          setFilterOpen(false);
                        }}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                          starredOnly
                            ? "bg-[#00366c]/10 font-bold text-[#00366c]"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Starred
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 flex gap-2 overflow-x-auto">
                {(
                  ["All", "Negotiations", "Support", "Unread"] as Category[]
                ).map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      setActiveCategory(category);
                      setSearchTerm("");
                    }}
                    className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${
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

            <div className="divide-y divide-slate-100">
              {loading || ticketsLoading ? (
                <div className="p-10 text-center">
                  <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#00366c]" />
                  <p className="text-sm text-slate-500">
                    Preparing your conversations...
                  </p>
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="p-10 text-center sm:p-14">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c]/10 text-[#00366c]">
                    <Users size={25} />
                  </div>

                  <h2 className="text-base font-bold text-slate-900">
                    No conversations found
                  </h2>

                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                    {searchTerm || starredOnly || activeCategory !== "All"
                      ? "Try changing your search or filters."
                      : "You do not have any support conversations yet."}
                  </p>

                  {!searchTerm &&
                    !starredOnly &&
                    activeCategory === "All" && (
                      <button
                        type="button"
                        onClick={openCompose}
                        className="mt-5 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0b4d91]"
                      >
                        Start a Conversation
                      </button>
                    )}
                </div>
              ) : (
                filteredTickets.map((ticket) => {
                  const isStarred = starredTickets.includes(ticket.id);
                  const category = getTicketCategory(ticket);

                  return (
                    <div
                      key={ticket.id}
                      className="group flex items-start gap-3 p-4 transition hover:bg-slate-50 sm:p-5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleStar(ticket.id)}
                        className={`mt-1 shrink-0 rounded-lg p-2 transition ${
                          isStarred
                            ? "text-[#D4A017]"
                            : "text-slate-300 hover:bg-slate-100 hover:text-[#D4A017]"
                        }`}
                        aria-label={
                          isStarred ? "Remove from starred" : "Add to starred"
                        }
                      >
                        <Star
                          size={18}
                          fill={isStarred ? "currentColor" : "none"}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => openTicket(ticket)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-bold text-slate-900">
                                {ticket.issue_title}
                              </h3>

                              <span className="rounded-full bg-[#00366c]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#00366c]">
                                {category}
                              </span>
                            </div>

                            <p className="line-clamp-2 text-sm leading-6 text-slate-500">
                              {ticket.issue_description}
                            </p>
                          </div>

                          <span className="shrink-0 text-xs text-slate-400">
                            {formatDate(ticket.updated_at || ticket.created_at)}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              ticket.status.toLowerCase() === "open"
                                ? "bg-emerald-50 text-emerald-700"
                                : ticket.status.toLowerCase() === "closed"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {getStatusLabel(ticket.status)}
                          </span>

                          <span className="text-xs text-slate-400">
                            {ticket.email}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => openTicket(ticket)}
                        className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Open conversation"
                      >
                        <MoreVertical size={18} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {!ticketsLoading && filteredTickets.length > 0 && (
              <div className="border-t border-slate-200 bg-[#f7f9fc] px-4 py-3 text-center text-xs text-slate-500">
                Showing {filteredTickets.length} conversation
                {filteredTickets.length === 1 ? "" : "s"}
              </div>
            )}
          </section>

          <div className="mt-5 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
            <ShieldCheck size={17} className="shrink-0 text-[#00366c]" />
            <span>
              Support conversations are connected to your DomyHeritage support
              tickets.
            </span>
          </div>
        </main>
      </div>

      {selectedThread && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-[20px] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div className="min-w-0 pr-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#00366c]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#00366c]">
                    {getTicketCategory(selectedThread)}
                  </span>

                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                    {getStatusLabel(selectedThread.status)}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-slate-900">
                  {selectedThread.issue_title}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeTicket}
                className="shrink-0 rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close conversation"
              >
                <X size={20} />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-5">
              <div className="rounded-2xl bg-[#f7f9fc] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {getFullName(profile)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {selectedThread.email}
                    </p>
                  </div>

                  <span className="text-xs text-slate-400">
                    {formatDate(selectedThread.created_at)}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
                  {selectedThread.issue_description}
                </p>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Ticket ID
                </p>

                <p className="mt-1 break-all text-sm font-medium text-slate-700">
                  {selectedThread.id}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-4">
                <p className="text-xs leading-5 text-amber-800">
                  This is a support ticket. Private direct messages are managed
                      separately in the Direct Messages section.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => toggleStar(selectedThread.id)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Star
                  size={17}
                  fill={
                    starredTickets.includes(selectedThread.id)
                      ? "currentColor"
                      : "none"
                  }
                />
                {starredTickets.includes(selectedThread.id)
                  ? "Starred"
                  : "Star"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedThread(null);
                  setRecipient(selectedThread.email || profile?.email || "");
                  setSubject(`Re: ${selectedThread.issue_title}`);
                  setMessage("");
                  setSendError("");
                  setSendSuccess("");
                  setComposeOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
              >
                <Edit3 size={17} />
                Reply
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedConversation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-slate-900">
                  {`${selectedConversation.participant?.first_name ?? ""} ${selectedConversation.participant?.last_name ?? ""}`.trim() || "Private conversation"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedConversation.subject || "Direct message"}
                </p>
              </div>

              <button
                type="button"
                onClick={closeDirectConversation}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close direct conversation"
              >
                <X size={20} />
              </button>
            </div>

            <div className="min-h-[200px] flex-1 space-y-4 overflow-y-auto bg-[#f7f9fc] p-5">
              {directMessagesLoading ? (
                <div className="py-10 text-center">
                  <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-[#00366c]" />
                  <p className="text-sm text-slate-500">
                    Loading messages...
                  </p>
                </div>
              ) : directMessages.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No messages in this conversation yet.
                </p>
              ) : (
                directMessages.map((item) => (
                  <div
                    key={item.id}
                    className={`flex ${item.is_mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${
                        item.is_mine
                          ? "rounded-br-md bg-[#00366c] text-white"
                          : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-6">
                        {item.body}
                      </p>

                      {item.attachments?.map((attachment, index) => (
                        <a
                          key={`${item.id}-${index}`}
                          href={attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-2 block break-all text-xs underline ${
                            item.is_mine ? "text-blue-100" : "text-[#00366c]"
                          }`}
                        >
                          {attachment.name || "View attachment"}
                        </a>
                      ))}

                      <p
                        className={`mt-2 text-right text-[10px] ${
                          item.is_mine ? "text-blue-100" : "text-slate-400"
                        }`}
                      >
                        {formatDate(item.created_at)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {directError && (
              <div className="border-t border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700">
                {directError}
              </div>
            )}

            <div className="border-t border-slate-200 p-4 sm:p-5">
              <textarea
                value={directMessageDraft}
                onChange={(event) => setDirectMessageDraft(event.target.value)}
                placeholder="Write your message..."
                rows={3}
                disabled={directSending}
                className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
              />

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSendDirectMessage()}
                  disabled={directSending || !directMessageDraft.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {directSending ? "Sending..." : "Send Message"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {directComposeOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-[20px] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  New Direct Message
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Start a private conversation with a DomyHeritage user.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDirectComposeOpen(false)}
                disabled={directSending}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close direct-message composer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {directSendError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {directSendError}
                </div>
              )}

              <div>
                <label
                  htmlFor="direct-message-recipient-id"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Recipient User ID
                </label>
                <input
                  id="direct-message-recipient-id"
                  type="text"
                  value={directRecipientId}
                  onChange={(event) => setDirectRecipientId(event.target.value)}
                  placeholder="Enter the recipient's user ID"
                  disabled={directSending}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Enter the user's ID, not their email address. The documented messaging API requires recipient_id.
                </p>
              </div>

              <div>
                <label
                  htmlFor="direct-message-subject"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Subject (optional)
                </label>
                <input
                  id="direct-message-subject"
                  type="text"
                  value={directSubject}
                  onChange={(event) => setDirectSubject(event.target.value)}
                  placeholder="Conversation subject"
                  disabled={directSending}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="direct-message-first-body"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Message
                </label>
                <textarea
                  id="direct-message-first-body"
                  value={directMessageDraft}
                  onChange={(event) => setDirectMessageDraft(event.target.value)}
                  placeholder="Write your first message..."
                  rows={5}
                  disabled={directSending}
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 p-5">
              <button
                type="button"
                onClick={() => setDirectComposeOpen(false)}
                disabled={directSending}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleStartDirectConversation()}
                disabled={directSending || !directRecipientId.trim() || !directMessageDraft.trim()}
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {directSending ? "Starting..." : "Start Conversation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {composeOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-[20px] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  New Conversation
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Create a DomyHeritage support ticket.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCompose}
                disabled={sending}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close composer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {sendError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {sendError}
                </div>
              )}

              {sendSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {sendSuccess}
                </div>
              )}

              <div>
                <label
                  htmlFor="agent-message-recipient"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Recipient
                </label>

                <input
                  id="agent-message-recipient"
                  type="email"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="user@example.com"
                  disabled={sending}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="agent-message-subject"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Subject
                </label>

                <input
                  id="agent-message-subject"
                  type="text"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="What can we help you with?"
                  disabled={sending}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="agent-message-body"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Message
                </label>

                <textarea
                  id="agent-message-body"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Describe your issue or request..."
                  rows={6}
                  disabled={sending}
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 p-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeCompose}
                disabled={sending}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void submitTicket()}
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Sending...
                  </>
                ) : (
                  <>
                    <CheckCheck size={17} />
                    Send Message
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
