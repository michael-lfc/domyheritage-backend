import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import {
  Check,
  Construction,
  EventBusy,
  NotificationsActive,
  Person,
  ReceiptLong,
  Settings,
  TrendingUp,
} from "@mui/icons-material";

import api from "../../services/api";
import DesktopSidebar from "../../navigation/DesktopSidebar";

type NotificationCategory =
  | "All Notifications"
  | "Rent Reminders"
  | "Payments"
  | "Maintenance"
  | "Returns";

type ApiNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

type NotificationItem = {
  id: string;
  category: Exclude<NotificationCategory, "All Notifications">;
  title: string;
  time: string;
  description: string;
  icon: ReactNode;
  tone: "error" | "secondary" | "primary" | "neutral";
  urgent?: boolean;
  read: boolean;
};

const categories: NotificationCategory[] = [
  "All Notifications",
  "Rent Reminders",
  "Payments",
  "Maintenance",
  "Returns",
];

const toneClasses = {
  error: {
    bar: "bg-[#ba1a1a]",
    icon: "bg-[#ffdad6] text-[#93000a]",
  },
  secondary: {
    bar: "bg-[#ffc641]",
    icon: "bg-[#fff1c7] text-[#715300]",
  },
  primary: {
    bar: "bg-[#00366c]",
    icon: "bg-[#d5e3ff] text-[#00366c]",
  },
  neutral: {
    bar: "bg-[#737782]",
    icon: "bg-[#e6e8eb] text-[#424751]",
  },
};

function getNotificationCategory(
  type: string,
): NotificationItem["category"] {
  const normalizedType = type.toLowerCase();

  if (
    normalizedType.includes("rent") ||
    normalizedType.includes("lease") ||
    normalizedType.includes("overdue")
  ) {
    return "Rent Reminders";
  }

  if (
    normalizedType.includes("payment") ||
    normalizedType.includes("transaction") ||
    normalizedType.includes("purchase")
  ) {
    return "Payments";
  }

  if (
    normalizedType.includes("maintenance") ||
    normalizedType.includes("repair")
  ) {
    return "Maintenance";
  }

  if (
    normalizedType.includes("return") ||
    normalizedType.includes("investment") ||
    normalizedType.includes("dividend")
  ) {
    return "Returns";
  }

  return "Payments";
}

function getNotificationTone(
  type: string,
): NotificationItem["tone"] {
  const normalizedType = type.toLowerCase();

  if (
    normalizedType.includes("rent") ||
    normalizedType.includes("overdue") ||
    normalizedType.includes("failed") ||
    normalizedType.includes("urgent")
  ) {
    return "error";
  }

  if (
    normalizedType.includes("return") ||
    normalizedType.includes("investment") ||
    normalizedType.includes("dividend")
  ) {
    return "secondary";
  }

  if (
    normalizedType.includes("maintenance") ||
    normalizedType.includes("booking") ||
    normalizedType.includes("viewing")
  ) {
    return "primary";
  }

  return "neutral";
}

function getNotificationIcon(type: string): ReactNode {
  const normalizedType = type.toLowerCase();

  if (
    normalizedType.includes("rent") ||
    normalizedType.includes("overdue")
  ) {
    return <EventBusy />;
  }

  if (
    normalizedType.includes("investment") ||
    normalizedType.includes("return") ||
    normalizedType.includes("dividend")
  ) {
    return <TrendingUp />;
  }

  if (normalizedType.includes("maintenance")) {
    return <Construction />;
  }

  if (
    normalizedType.includes("payment") ||
    normalizedType.includes("transaction")
  ) {
    return <ReceiptLong />;
  }

  if (
    normalizedType.includes("booking") ||
    normalizedType.includes("viewing")
  ) {
    return <EventBusy />;
  }

  return <NotificationsActive />;
}

function formatNotificationTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 0) {
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (diffMinutes < 1) {
    return "Just now";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays === 1) {
    return "Yesterday";
  }

  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function mapNotification(
  notification: ApiNotification,
): NotificationItem {
  const category = getNotificationCategory(notification.type);
  const normalizedType = notification.type.toLowerCase();

  return {
    id: notification.id,
    category,
    title: notification.title,
    time: formatNotificationTime(notification.created_at),
    description: notification.message,
    icon: getNotificationIcon(notification.type),
    tone: getNotificationTone(notification.type),
    urgent:
      normalizedType.includes("urgent") ||
      normalizedType.includes("overdue"),
    read: notification.is_read,
  };
}

export default function Notifications() {
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] =
    useState<NotificationCategory>("All Notifications");

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [markingIds, setMarkingIds] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    let mounted = true;

    const fetchNotifications = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await api<unknown>(
          "/user/my-notifications",
        );

        if (!mounted) {
          return;
        }

        // Swagger responses may wrap the notification list in data
        // or in data.data. Normalize supported shapes defensively.
        const payload = response as {
          data?: unknown;
        } | null;

        const nestedPayload = payload?.data as {
          data?: unknown;
        } | null | undefined;

        const notifications: ApiNotification[] =
          Array.isArray(response)
            ? response as ApiNotification[]
            : Array.isArray(payload?.data)
              ? payload.data as ApiNotification[]
              : Array.isArray(nestedPayload?.data)
                ? nestedPayload.data as ApiNotification[]
                : payload?.data &&
                    typeof payload.data === "object" &&
                    "id" in payload.data
                  ? [payload.data as ApiNotification]
                  : response &&
                      typeof response === "object" &&
                      "id" in response
                    ? [response as ApiNotification]
                    : [];

        setItems(
          notifications
            .filter(
              (notification) =>
                notification &&
                notification.id != null,
            )
            .map((notification) => ({
              ...mapNotification(notification),
              id: String(notification.id),
              read: Boolean(notification.is_read),
            })),
        );
      } catch (err) {
        if (!mounted) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load notifications.",
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchNotifications();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredNotifications = useMemo(() => {
    if (activeCategory === "All Notifications") {
      return items;
    }

    return items.filter(
      (item) => item.category === activeCategory,
    );
  }, [activeCategory, items]);

  const unreadCount = items.filter(
    (item) => !item.read,
  ).length;

  const markAllAsRead = async () => {
    if (unreadCount === 0 || markingAll) {
      return;
    }

    const previousItems = items;

    setItems((current) =>
      current.map((notification) => ({
        ...notification,
        read: true,
      })),
    );

    try {
      setMarkingAll(true);
      setError(null);

      await api("/notification/read-all", {
        method: "PATCH",
      });
    } catch (err) {
      setItems(previousItems);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark all notifications as read.",
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const markAsRead = async (id: string) => {
    const notification = items.find(
      (item) => item.id === id,
    );

    if (
      !notification ||
      notification.read ||
      markingIds.has(id)
    ) {
      return;
    }

    const previousItems = items;

    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, read: true }
          : item,
      ),
    );

    setMarkingIds((current) => {
      const next = new Set(current);
      next.add(id);
      return next;
    });

    try {
      setError(null);

      await api(
        `/user/notifications/${encodeURIComponent(id)}/read`,
        {
          method: "PATCH",
        },
      );
    } catch (err) {
      setItems(previousItems);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark notification as read.",
      );
    } finally {
      setMarkingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-['Inter',sans-serif] text-[#191c1e]">
      <DesktopSidebar />

      <main className="min-h-screen md:ml-[260px]">
        <header className="sticky top-0 z-30 border-b border-[#c2c6d2] bg-[#f7f9fc]/95 backdrop-blur-md md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="text-lg font-bold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Notifications"
                className="relative rounded-lg p-2 text-[#00366c] hover:bg-[#e6e8eb]"
              >
                <NotificationsActive />

                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#ba1a1a] ring-2 ring-[#f7f9fc]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate("/profile")}
                aria-label="Profile"
                className="h-8 w-8 overflow-hidden rounded-full border border-[#c2c6d2] bg-[#e0e3e6]"
              >
                <span className="flex h-full w-full items-center justify-center text-[#00366c]">
                  <Person fontSize="small" />
                </span>
              </button>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1180px] px-4 pb-24 pt-5 sm:px-6 md:px-8 md:pb-12 md:pt-8 lg:px-10">
          <section className="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#00366c]">
                Notification Center
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-[#191c1e] sm:text-3xl">
                  Notifications
                </h1>

                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#ffdad6] px-2.5 py-1 text-[11px] font-bold text-[#93000a]">
                    {unreadCount} new
                  </span>
                )}
              </div>

              <p className="mt-1 max-w-xl text-sm text-[#737782]">
                Stay updated with your property, payment,
                maintenance, and investment activity.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={
                  unreadCount === 0 ||
                  markingAll ||
                  loading
                }
                className="flex items-center gap-2 rounded-xl bg-[#e6e8eb] px-3.5 py-2 text-xs font-semibold text-[#424751] transition hover:bg-[#e0e3e6] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                <Check fontSize="small" />
                {markingAll
                  ? "Marking..."
                  : "Mark all as read"}
              </button>

              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="flex items-center gap-2 rounded-xl bg-[#e6e8eb] px-3.5 py-2 text-xs font-semibold text-[#424751] transition hover:bg-[#e0e3e6] sm:text-sm"
              >
                <Settings fontSize="small" />
                Settings
              </button>
            </div>
          </section>

          {error && (
            <div className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-[#ffdad6] bg-[#fff5f4] px-4 py-3 text-xs text-[#93000a] sm:text-sm">
              <span className="min-w-0">{error}</span>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="shrink-0 font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}

          <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categories.map((category) => {
              const active = activeCategory === category;

              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition sm:px-5 sm:py-2.5 sm:text-sm ${
                    active
                      ? "bg-[#00366c] text-white shadow-sm"
                      : "bg-[#eceef1] text-[#424751] hover:bg-[#e0e3e6]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {loading ? (
            <section className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-2xl border border-[#c2c6d2] bg-white p-4 sm:p-5"
                >
                  <div className="flex gap-3 sm:gap-4">
                    <div className="h-11 w-11 shrink-0 rounded-xl bg-[#e6e8eb]" />

                    <div className="min-w-0 flex-1">
                      <div className="mb-2 h-4 w-1/3 rounded bg-[#e6e8eb]" />
                      <div className="mb-2 h-3 w-full rounded bg-[#e6e8eb]" />
                      <div className="h-3 w-2/3 rounded bg-[#e6e8eb]" />
                    </div>
                  </div>
                </div>
              ))}
            </section>
          ) : (
            <section className="space-y-3">
              {filteredNotifications.length === 0 ? (
                <div className="rounded-2xl border border-[#c2c6d2] bg-white px-5 py-14 text-center">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#e6e8eb] text-[#737782]">
                    <NotificationsActive />
                  </div>

                  <h2 className="text-base font-bold sm:text-lg">
                    No notifications
                  </h2>

                  <p className="mx-auto mt-1 max-w-sm text-xs text-[#737782] sm:text-sm">
                    There are no alerts in this category right now.
                  </p>
                </div>
              ) : (
                filteredNotifications.map((notification) => {
                  const tone =
                    toneClasses[notification.tone];

                  return (
                    <article
                      key={notification.id}
                      onClick={() =>
                        markAsRead(notification.id)
                      }
                      className={`relative flex cursor-pointer gap-3 overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:gap-4 sm:p-5 ${
                        notification.read
                          ? "opacity-70"
                          : ""
                      }`}
                    >
                      <div
                        className={`absolute bottom-0 left-0 top-0 w-1 ${tone.bar}`}
                      />

                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 ${tone.icon}`}
                      >
                        {notification.icon}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 flex-wrap items-center gap-2 pr-2">
                            <h2 className="text-sm font-bold text-[#191c1e] sm:text-base">
                              {notification.title}
                            </h2>

                            {notification.urgent && (
                              <span className="rounded-full bg-[#ba1a1a]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#ba1a1a]">
                                Urgent
                              </span>
                            )}

                            {!notification.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                            )}
                          </div>

                          <span className="shrink-0 text-[11px] font-medium text-[#737782]">
                            {notification.time}
                          </span>
                        </div>

                        <p className="text-xs leading-5 text-[#424751] sm:text-sm sm:leading-6">
                          {notification.description}
                        </p>

                        {!notification.read && (
                          <p className="mt-1.5 text-[10px] font-semibold text-[#00366c] sm:text-xs">
                            Tap to mark as read
                          </p>
                        )}

                        {markingIds.has(notification.id) && (
                          <p className="mt-1.5 text-[10px] font-medium text-[#737782] sm:text-xs">
                            Updating...
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
