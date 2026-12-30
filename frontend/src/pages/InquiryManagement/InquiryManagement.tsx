import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  FileText,
  Filter,
  Inbox,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import api from "../../services/api";

type InquiryPriority = "High Priority" | "VIP" | "Normal";

type InquiryStatus =
  | "Offer Pending"
  | "Viewing Request"
  | "Info Request"
  | "Follow-up";

type Inquiry = {
  id: number;
  name: string;
  initials?: string;
  property: string;
  propertyId?: string;
  message: string;
  time: string;
  priority: InquiryPriority;
  status: InquiryStatus;
  unread?: boolean;
  online?: boolean;
  avatar?: string;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
  phone?: string;
  agency_name?: string;
  agency_address?: string;
  years_experience?: number;
  license_number?: string;
};

type AgentDashboard = {
  role?: string;
  summary?: {
    total_listings?: number;
    approved_listings?: number;
    pending_listings?: number;
    total_views?: number;
    total_favorites?: number;
  };
  recent_listings?: Array<{
    id?: string;
    property_title?: string;
    status?: string;
    availability_status?: string;
    view_count?: number;
    city?: string;
    price?: string;
    images?: string[];
  }>;
};

type NotificationItem = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type Viewing = {
  id: string;
  user_id?: string;
  property_id?: string;
  scheduled_date?: string;
  status?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    address?: string;
    city?: string;
  };
};

type Property = {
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
  property_description?: string;
  images?: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type NotificationResponse = NotificationItem[] | ApiResponse<NotificationItem[]>;

type ViewingResponse = Viewing[] | ApiResponse<Viewing[]>;

type PropertyResponse = ApiResponse<Property>;

type InquiryFilter = "All" | "High Priority" | "VIP" | "Unread";

const initialInquiries: Inquiry[] = [
  {
    id: 1,
    name: "Eleanor Vance",
    initials: "EV",
    property: "The Belvedere Penthouse",
    message:
      "I'd like to arrange a private viewing of the penthouse. Please let me know the earliest available time.",
    time: "10:42 AM",
    priority: "High Priority",
    status: "Viewing Request",
    unread: true,
    online: true,
  },
  {
    id: 2,
    name: "James Davenport",
    initials: "JD",
    property: "1440 Ocean Drive",
    message:
      "Could you provide more information about the property's payment terms and available amenities?",
    time: "9:18 AM",
    priority: "Normal",
    status: "Info Request",
    unread: true,
    online: false,
  },
  {
    id: 3,
    name: "Sarah & Tom Jenkins",
    initials: "ST",
    property: "Maplewood Estates Plot 4",
    message:
      "We are still interested and wanted to follow up regarding the documents we discussed.",
    time: "Yesterday",
    priority: "Normal",
    status: "Follow-up",
    unread: false,
    online: true,
  },
  {
    id: 4,
    name: "Arthur Sterling",
    initials: "AS",
    property: "Portfolio Investment Opportunities (3 Properties)",
    message:
      "We would like to discuss the investment structure and next steps for the three properties.",
    time: "Yesterday",
    priority: "VIP",
    status: "Offer Pending",
    unread: true,
    online: false,
  },
];

const getInitials = (profile?: UserProfile) => {
  const first = profile?.first_name?.trim()?.[0] || "";
  const last = profile?.last_name?.trim()?.[0] || "";

  return `${first}${last}`.toUpperCase() || "AG";
};

const getApiErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to complete the request.";
};

const formatDateTime = (value?: string) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const unwrapData = <T,>(response: ApiResponse<T> | T): T => {
  if (
    typeof response === "object" &&
    response !== null &&
    "data" in response
  ) {
    return (response as ApiResponse<T>).data as T;
  }

  return response as T;
};

export default function InquiryManagement() {
  const [inquiries, setInquiries] = useState<Inquiry[]>(initialInquiries);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<AgentDashboard | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [viewings, setViewings] = useState<Viewing[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(
    null,
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");
  const [filterBy, setFilterBy] = useState<InquiryFilter>("All");

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");

  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState<number | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showViewingsModal, setShowViewingsModal] = useState(false);
  const [showPropertyModal, setShowPropertyModal] = useState(false);

  const [schedulePropertyId, setSchedulePropertyId] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleNotes, setScheduleNotes] = useState("");

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [loadingViewings, setLoadingViewings] = useState(false);
  const [loadingProperty, setLoadingProperty] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [savingViewing, setSavingViewing] = useState(false);

  const [notice, setNotice] = useState("");

  const showNotice = (message: string) => {
    setNotice(message);

    window.setTimeout(() => {
      setNotice("");
    }, 3500);
  };

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      setLoadingProfile(true);

      try {
        const response = await api<ApiResponse<UserProfile>>(
          "/user/fetch-user",
        );

        if (mounted) {
          setProfile(unwrapData(response));
        }
      } catch (error) {
        if (mounted) {
          showNotice(getApiErrorMessage(error));
        }
      } finally {
        if (mounted) {
          setLoadingProfile(false);
        }
      }
    };

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoadingDashboard(true);

      try {
        const response = await api<ApiResponse<AgentDashboard>>(
          "/dashboard/agent",
        );

        if (mounted) {
          setDashboard(unwrapData(response));
        }
      } catch (error) {
        if (mounted) {
          showNotice(getApiErrorMessage(error));
        }
      } finally {
        if (mounted) {
          setLoadingDashboard(false);
        }
      }
    };

    void loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  const loadNotifications = async () => {
    setLoadingNotifications(true);

    try {
      const response = await api<NotificationResponse>(
        "/notification/my-notifications",
      );

      const data = unwrapData(response);

      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    } finally {
      setLoadingNotifications(false);
    }
  };

  const loadViewings = async () => {
    setLoadingViewings(true);

    try {
      const response = await api<ViewingResponse>(
        "/viewing/my-viewings",
      );

      const data = unwrapData(response);

      setViewings(Array.isArray(data) ? data : []);
      setShowViewingsModal(true);
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    } finally {
      setLoadingViewings(false);
    }
  };

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch (error) {
      showNotice(getApiErrorMessage(error));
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

      showNotice("All notifications marked as read.");
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    }
  };

  const markAsRead = (id: number) => {
    setInquiries((current) =>
      current.map((inquiry) =>
        inquiry.id === id
          ? {
              ...inquiry,
              unread: false,
            }
          : inquiry,
      ),
    );
  };

  const handleReply = (inquiry: Inquiry) => {
    markAsRead(inquiry.id);
    setReplyingId(inquiry.id);
    setReplyText("");
    setShowMoreMenu(null);
  };

  const submitLocalReply = () => {
    if (!replyingId || !replyText.trim()) return;

    showNotice(
      "Reply prepared locally. No inquiry-reply API is documented by the backend.",
    );

    setReplyingId(null);
    setReplyText("");
  };

  const generateAiReply = async () => {
    if (!aiPrompt.trim()) {
      showNotice("Enter a prompt first.");
      return;
    }

    setLoadingAi(true);
    setAiResponse("");

    try {
      const response = await api<ApiResponse<{ response?: string }>>(
        "/ai/assistant",
        {
          method: "POST",
          body: JSON.stringify({
            prompt: aiPrompt.trim(),
          }),
        },
      );

      const data = unwrapData(response);
      const generatedResponse = data?.response || "";

      setAiResponse(generatedResponse);

      if (!generatedResponse) {
        showNotice("The AI assistant returned no response.");
      }
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    } finally {
      setLoadingAi(false);
    }
  };

  const handleAssign = () => {
    if (!selectedIds.length) {
      showNotice("Select at least one inquiry first.");
      return;
    }

    showNotice(
      "Assignment is not persisted because no inquiry-assignment API is documented.",
    );
  };

  const handleArchive = () => {
    if (!selectedIds.length) {
      showNotice("Select at least one inquiry first.");
      return;
    }

    setInquiries((current) =>
      current.filter((inquiry) => !selectedIds.includes(inquiry.id)),
    );

    setSelectedIds([]);
    showNotice("Selected inquiries archived locally.");
  };

  const handleDelete = () => {
    if (!selectedIds.length) {
      showNotice("Select at least one inquiry first.");
      return;
    }

    setInquiries((current) =>
      current.filter((inquiry) => !selectedIds.includes(inquiry.id)),
    );

    setSelectedIds([]);
    showNotice("Selected inquiries removed locally.");
  };

  const handleStar = () => {
    showNotice(
      "Property favorites are supported by the API, but inquiry starring is not documented.",
    );
  };

  const handleSchedule = () => {
    setSchedulePropertyId("");
    setScheduleDate("");
    setScheduleNotes("");
    setShowScheduleModal(true);
  };

  const submitSchedule = async () => {
    if (!schedulePropertyId.trim()) {
      showNotice("Enter a property ID.");
      return;
    }

    if (!scheduleDate) {
      showNotice("Select a viewing date and time.");
      return;
    }

    setSavingViewing(true);

    try {
      const scheduledDate = new Date(scheduleDate).toISOString();

      const response = await api<ApiResponse<{ viewing?: Viewing }>>(
        "/viewing/schedule",
        {
          method: "POST",
          body: JSON.stringify({
            property_id: schedulePropertyId.trim(),
            scheduled_date: scheduledDate,
            notes: scheduleNotes.trim(),
          }),
        },
      );

      const data = unwrapData(response);

      if (data?.viewing) {
        setViewings((current) => [data.viewing as Viewing, ...current]);
      }

      setShowScheduleModal(false);
      showNotice("Viewing scheduled successfully.");
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    } finally {
      setSavingViewing(false);
    }
  };

  const updateViewingStatus = async (
    viewingId: string,
    status: string,
  ) => {
    try {
      await api(
        `/viewing/${viewingId}/status?status=${encodeURIComponent(status)}`,
        {
          method: "PATCH",
        },
      );

      setViewings((current) =>
        current.map((viewing) =>
          viewing.id === viewingId
            ? {
                ...viewing,
                status,
              }
            : viewing,
        ),
      );

      showNotice("Viewing status updated successfully.");
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    }
  };

  const openProperty = async (propertyId?: string) => {
    if (!propertyId) {
      showNotice("No property ID is available.");
      return;
    }

    setLoadingProperty(true);

    try {
      const response = await api<PropertyResponse>(
        `/property/${propertyId}`,
      );

      setSelectedProperty(unwrapData(response));
      setShowPropertyModal(true);
    } catch (error) {
      showNotice(getApiErrorMessage(error));
    } finally {
      setLoadingProperty(false);
    }
  };

  const filteredInquiries = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    const filtered = inquiries.filter((inquiry) => {
      const matchesSearch =
        !normalizedSearch ||
        [
          inquiry.name,
          inquiry.property,
          inquiry.message,
          inquiry.status,
          inquiry.priority,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesFilter =
        filterBy === "All" ||
        (filterBy === "Unread" && inquiry.unread) ||
        inquiry.priority === filterBy;

      return matchesSearch && matchesFilter;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "Urgent") {
        const priorityRank: Record<InquiryPriority, number> = {
          "High Priority": 0,
          VIP: 1,
          Normal: 2,
        };

        return (
          priorityRank[a.priority] -
          priorityRank[b.priority]
        );
      }

      if (sortBy === "Unread") {
        return Number(Boolean(b.unread)) - Number(Boolean(a.unread));
      }

      return b.id - a.id;
    });
  }, [filterBy, inquiries, searchTerm, sortBy]);

  const unreadNotificationCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const selectedAll =
    filteredInquiries.length > 0 &&
    filteredInquiries.every((inquiry) =>
      selectedIds.includes(inquiry.id),
    );

  const toggleSelectAll = () => {
    if (selectedAll) {
      setSelectedIds([]);
      return;
    }

    setSelectedIds(filteredInquiries.map((inquiry) => inquiry.id));
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  };

  const navigateTo = (path: string) => {
    window.location.href = path;
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {notice && (
        <div className="fixed right-5 top-5 z-[100] max-w-sm rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl">
          {notice}
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo("/dashboard")}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={20} />
            </button>

            <div>
              <h1 className="text-lg font-bold">Inquiry Management</h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Manage your property inquiries and customer communication
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={async () => {
                  setShowNotifications((current) => !current);

                  if (!notifications.length) {
                    await loadNotifications();
                  }
                }}
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell size={20} />

                {unreadNotificationCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadNotificationCount > 9
                      ? "9+"
                      : unreadNotificationCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-12 z-50 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <h3 className="font-semibold">Notifications</h3>
                      <p className="text-xs text-slate-500">
                        {loadingNotifications
                          ? "Loading..."
                          : `${notifications.length} notifications`}
                      </p>
                    </div>

                    {notifications.some(
                      (notification) => !notification.is_read,
                    ) && (
                      <button
                        type="button"
                        onClick={markAllNotificationsAsRead}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 && !loadingNotifications ? (
                      <div className="px-5 py-8 text-center text-sm text-slate-500">
                        No notifications available.
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            if (!notification.is_read) {
                              void markNotificationAsRead(
                                notification.id,
                              );
                            }
                          }}
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                            notification.is_read
                              ? ""
                              : "bg-blue-50/50"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 rounded-lg bg-blue-100 p-2 text-blue-600">
                              <Bell size={15} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-sm font-semibold">
                                  {notification.title ||
                                    "Notification"}
                                </p>

                                {!notification.is_read && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                                )}
                              </div>

                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {notification.message ||
                                  "No notification message."}
                              </p>

                              {notification.created_at && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {formatDateTime(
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
            </div>

            <button
              type="button"
              onClick={() => navigateTo("/settings")}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Settings"
            >
              <Settings size={20} />
            </button>

            <button
              type="button"
              onClick={() => navigateTo("/profile")}
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-100"
            >
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-slate-900 text-xs font-bold text-white">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(profile || undefined)
                )}
              </div>

              <div className="hidden text-left sm:block">
                <p className="text-sm font-semibold">
                  {profile
                    ? `${profile.first_name || ""} ${
                        profile.last_name || ""
                      }`.trim() || "Agent"
                    : "Agent"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {loadingProfile
                    ? "Loading..."
                    : profile?.role || "Agent"}
                </p>
              </div>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
          <div className="sticky top-16 p-4">
            <nav className="space-y-1">
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white"
              >
                <MessageCircle size={18} />
                Active Chats
                <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-xs">
                  {inquiries.length}
                </span>
              </button>

              <button
                type="button"
                onClick={handleArchive}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Archive size={18} />
                Archive
              </button>

              <button
                type="button"
                onClick={handleStar}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Star size={18} />
                Starred
              </button>

              <button
                type="button"
                onClick={handleAssign}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Users size={18} />
                Team Hub
              </button>

              <button
                type="button"
                onClick={() =>
                  showNotice("Help Center is not backed by a documented API.")
                }
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <CircleHelp size={18} />
                Help Center
              </button>
            </nav>

            <div className="mt-8 rounded-2xl bg-slate-50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Agent Overview
                </p>

                {loadingDashboard && (
                  <span className="text-[10px] text-slate-400">
                    Loading
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-lg font-bold">
                    {dashboard?.summary?.total_listings ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Listings
                  </p>
                </div>

                <div>
                  <p className="text-lg font-bold">
                    {dashboard?.summary?.approved_listings ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Approved
                  </p>
                </div>

                <div>
                  <p className="text-lg font-bold">
                    {dashboard?.summary?.total_views ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Views
                  </p>
                </div>

                <div>
                  <p className="text-lg font-bold">
                    {dashboard?.summary?.total_favorites ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Favorites
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="border-b border-slate-200 bg-white px-4 py-5 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-xl font-bold">Customer Inquiries</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Respond to and manage property inquiries.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSchedule}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <Check size={17} />
                  Schedule
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAiPrompt("");
                    setAiResponse("");
                    setShowAiModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                >
                  <MessageCircle size={17} />
                  AI Assistant
                </button>

                <button
                  type="button"
                  onClick={loadViewings}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <FileText size={17} />
                  {loadingViewings ? "Loading..." : "My Viewings"}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 lg:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(event.target.value)
                  }
                  placeholder="Search inquiries..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
                />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowSortMenu((current) => !current)
                  }
                  className="flex h-11 w-full items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 lg:w-auto"
                >
                  <span>Sort: {sortBy}</span>
                  <ChevronDown size={16} />
                </button>

                {showSortMenu && (
                  <div className="absolute right-0 top-12 z-30 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    {[
                      "Newest First",
                      "Urgent",
                      "Unread",
                    ].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setSortBy(option);
                          setShowSortMenu(false);
                        }}
                        className={`block w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 ${
                          sortBy === option
                            ? "font-semibold text-slate-900"
                            : "text-slate-600"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowFilterMenu((current) => !current)
                  }
                  className="flex h-11 w-full items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 lg:w-auto"
                >
                  <span className="flex items-center gap-2">
                    <Filter size={16} />
                    {filterBy}
                  </span>
                  <ChevronDown size={16} />
                </button>

                {showFilterMenu && (
                  <div className="absolute right-0 top-12 z-30 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    {[
                      "All",
                      "High Priority",
                      "VIP",
                      "Unread",
                    ].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setFilterBy(option as InquiryFilter);
                          setShowFilterMenu(false);
                        }}
                        className={`block w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 ${
                          filterBy === option
                            ? "font-semibold text-slate-900"
                            : "text-slate-600"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    selectedAll
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white"
                  }`}
                  aria-label="Select all"
                >
                  {selectedAll && <Check size={13} />}
                </button>

                <span className="text-sm text-slate-500">
                  {selectedIds.length
                    ? `${selectedIds.length} selected`
                    : `${filteredInquiries.length} inquiries`}
                </span>
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleAssign}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    <UserPlus size={14} />
                    Assign
                  </button>

                  <button
                    type="button"
                    onClick={handleArchive}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Archive size={14} />
                    Archive
                  </button>

                  <button
                    type="button"
                    onClick={handleDelete}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>

          <section className="p-4 sm:p-6 lg:p-8">
            <div className="space-y-3">
              {filteredInquiries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                  <Inbox
                    size={36}
                    className="mx-auto text-slate-300"
                  />
                  <h3 className="mt-4 font-semibold">
                    No inquiries found
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Try changing your search or filter.
                  </p>
                </div>
              ) : (
                filteredInquiries.map((inquiry) => (
                  <article
                    key={inquiry.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5 ${
                      inquiry.unread
                        ? "border-slate-300"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex gap-3 sm:gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          toggleSelected(inquiry.id)
                        }
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          selectedIds.includes(inquiry.id)
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-300"
                        }`}
                        aria-label={`Select ${inquiry.name}`}
                      >
                        {selectedIds.includes(inquiry.id) && (
                          <Check size={13} />
                        )}
                      </button>

                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">
                        {inquiry.avatar ? (
                          <img
                            src={inquiry.avatar}
                            alt={inquiry.name}
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          inquiry.initials ||
                          inquiry.name
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3
                                className={`truncate text-sm ${
                                  inquiry.unread
                                    ? "font-bold"
                                    : "font-semibold"
                                }`}
                              >
                                {inquiry.name}
                              </h3>

                              {inquiry.online && (
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              )}

                              {inquiry.unread && (
                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-600">
                                  Unread
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                openProperty(inquiry.propertyId)
                              }
                              className="mt-1 text-left text-xs font-medium text-slate-500 hover:text-slate-900"
                            >
                              {inquiry.property}
                            </button>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] text-slate-400">
                              {inquiry.time}
                            </span>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setShowMoreMenu(
                                    showMoreMenu === inquiry.id
                                      ? null
                                      : inquiry.id,
                                  )
                                }
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label="More actions"
                              >
                                <MoreHorizontal size={18} />
                              </button>

                              {showMoreMenu === inquiry.id && (
                                <div className="absolute right-0 top-9 z-30 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleReply(inquiry)
                                    }
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium hover:bg-slate-50"
                                  >
                                    <Send size={14} />
                                    Quick Reply
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      markAsRead(inquiry.id);
                                      setShowMoreMenu(null);
                                      showNotice(
                                        "Inquiry marked as read locally.",
                                      );
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium hover:bg-slate-50"
                                  >
                                    <Check size={14} />
                                    Mark as Read
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleStar();
                                      setShowMoreMenu(null);
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium hover:bg-slate-50"
                                  >
                                    <Star size={14} />
                                    Star Inquiry
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">
                          {inquiry.message}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              inquiry.priority === "VIP"
                                ? "bg-purple-50 text-purple-700"
                                : inquiry.priority ===
                                    "High Priority"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {inquiry.priority}
                          </span>

                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                            {inquiry.status}
                          </span>

                          <div className="ml-auto flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleReply(inquiry)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                            >
                              <Send size={13} />
                              Reply
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setAiPrompt(
                                  `Help me prepare a professional response to this inquiry from ${inquiry.name} regarding ${inquiry.property}: ${inquiry.message}`,
                                );
                                setAiResponse("");
                                setShowAiModal(true);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                              AI Reply
                            </button>
                          </div>
                        </div>

                        {replyingId === inquiry.id && (
                          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <textarea
                              value={replyText}
                              onChange={(event) =>
                                setReplyText(event.target.value)
                              }
                              rows={4}
                              placeholder="Write your reply..."
                              className="w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-slate-400"
                            />

                            <div className="mt-2 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingId(null);
                                  setReplyText("");
                                }}
                                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-white"
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                onClick={submitLocalReply}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                              >
                                <Send size={13} />
                                Prepare Reply
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                    <ShieldCheck size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold">
                      Agent Verification
                    </h3>
                    <p className="text-xs text-slate-500">
                      {profile?.is_verified
                        ? "Your account is verified."
                        : "Verification status is pending."}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-lg font-bold">
                      {dashboard?.summary?.pending_listings ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">
                      Pending listings
                    </p>
                  </div>

                  <div>
                    <p className="text-lg font-bold">
                      {dashboard?.summary?.approved_listings ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">
                      Approved listings
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                    <FileText size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold">
                      Recent Listings
                    </h3>
                    <p className="text-xs text-slate-500">
                      From your agent dashboard
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {dashboard?.recent_listings
                    ?.slice(0, 3)
                    .map((listing) => (
                      <button
                        key={listing.id}
                        type="button"
                        onClick={() =>
                          navigateTo(
                            `/property-details/${listing.id}`,
                          )
                        }
                        className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {listing.property_title ||
                              "Property"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {listing.city || "—"} ·{" "}
                            {listing.status || "—"}
                          </p>
                        </div>

                        <ChevronDown
                          size={15}
                          className="-rotate-90 text-slate-400"
                        />
                      </button>
                    ))}

                  {!dashboard?.recent_listings?.length && (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No recent listings available.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => navigateTo("/dashboard")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold"
              >
                <Menu size={17} />
                Dashboard
              </button>

              <button
                type="button"
                onClick={() => navigateTo("/properties")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold"
              >
                <FileText size={17} />
                Listings
              </button>

              <button
                type="button"
                onClick={() => navigateTo("/profile")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold"
              >
                <Users size={17} />
                Profile
              </button>
            </div>
          </section>
        </main>
      </div>

      {showScheduleModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-bold">Schedule Property Viewing</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Uses the documented viewing scheduling endpoint.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Property ID
                </span>
                <input
                  value={schedulePropertyId}
                  onChange={(event) =>
                    setSchedulePropertyId(event.target.value)
                  }
                  placeholder="Property UUID"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Date & Time
                </span>
                <input
                  type="datetime-local"
                  value={scheduleDate}
                  onChange={(event) =>
                    setScheduleDate(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Notes
                </span>
                <textarea
                  value={scheduleNotes}
                  onChange={(event) =>
                    setScheduleNotes(event.target.value)
                  }
                  rows={4}
                  placeholder="Please call before arriving..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={savingViewing}
                onClick={() => void submitSchedule()}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {savingViewing
                  ? "Scheduling..."
                  : "Schedule Viewing"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showViewingsModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-bold">My Scheduled Viewings</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {viewings.length} scheduled viewing
                  {viewings.length === 1 ? "" : "s"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowViewingsModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-5">
              {viewings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-5 py-12 text-center text-sm text-slate-500">
                  No scheduled viewings found.
                </div>
              ) : (
                <div className="space-y-3">
                  {viewings.map((viewing) => (
                    <div
                      key={viewing.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="font-semibold">
                            {viewing.property?.property_title ||
                              viewing.property_id ||
                              "Property"}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            {viewing.property?.address ||
                              viewing.property?.city ||
                              ""}
                          </p>

                          <p className="mt-2 text-sm font-medium">
                            {formatDateTime(
                              viewing.scheduled_date,
                            )}
                          </p>

                          {viewing.notes && (
                            <p className="mt-2 text-xs leading-5 text-slate-500">
                              {viewing.notes}
                            </p>
                          )}
                        </div>

                        <select
                          value={viewing.status || "pending"}
                          onChange={(event) =>
                            void updateViewingStatus(
                              viewing.id,
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                        >
                          <option value="pending">
                            Pending
                          </option>
                          <option value="confirmed">
                            Confirmed
                          </option>
                          <option value="cancelled">
                            Cancelled
                          </option>
                          <option value="completed">
                            Completed
                          </option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showAiModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-bold">Domy Heritage AI Assistant</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Powered by the documented `/ai/assistant` API.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <textarea
                value={aiPrompt}
                onChange={(event) =>
                  setAiPrompt(event.target.value)
                }
                rows={6}
                placeholder="Ask the Domy Heritage AI Assistant..."
                className="w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-slate-400"
              />

              <button
                type="button"
                disabled={loadingAi}
                onClick={() => void generateAiReply()}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                <MessageCircle size={16} />
                {loadingAi
                  ? "Generating..."
                  : "Generate Response"}
              </button>

              {aiResponse && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <ShieldCheck size={14} />
                    AI Response
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {aiResponse}
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(
                        aiResponse,
                      );
                      showNotice(
                        "AI response copied to clipboard.",
                      );
                    }}
                    className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-100"
                  >
                    Copy Response
                  </button>
                </div>
              )}

              <p className="text-[11px] leading-5 text-slate-400">
                The AI endpoint generates assistance only. The backend
                documentation does not expose an inquiry-message send
                endpoint, so generated replies are not automatically
                sent to customers.
              </p>
            </div>
          </div>
        </div>
      )}

      {showPropertyModal && selectedProperty && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-bold">
                  {selectedProperty.property_title ||
                    "Property Details"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedProperty.address || ""}
                  {selectedProperty.city
                    ? `, ${selectedProperty.city}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowPropertyModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5">
              {selectedProperty.images?.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selectedProperty.images
                    .slice(0, 6)
                    .map((image, index) => {
                      const imageUrl =
                        image.image_url || image.url;

                      if (!imageUrl) return null;

                      return (
                        <img
                          key={
                            image.id ||
                            `${imageUrl}-${index}`
                          }
                          src={imageUrl}
                          alt={
                            selectedProperty.property_title ||
                            "Property"
                          }
                          className="h-32 w-full rounded-xl object-cover"
                        />
                      );
                    })}
                </div>
              ) : null}

              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] uppercase text-slate-400">
                    Price
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {selectedProperty.currency || ""}
                    {selectedProperty.price || "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] uppercase text-slate-400">
                    Type
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {selectedProperty.property_type || "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] uppercase text-slate-400">
                    Bedrooms
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {selectedProperty.bedrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] uppercase text-slate-400">
                    Bathrooms
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {selectedProperty.bathrooms ?? "—"}
                  </p>
                </div>
              </div>

              {selectedProperty.property_description && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold">
                    Description
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {selectedProperty.property_description}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {loadingProperty && (
        <div className="fixed bottom-5 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl">
          Loading property...
        </div>
      )}
    </div>
  );
}
