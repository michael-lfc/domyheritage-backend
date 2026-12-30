import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Download,
  FileSignature,
  FileText,
  Gavel,
  LayoutDashboard,
  Lock,
  Menu,
  MessageCircle,
  Reply,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type NoticeType = "success" | "info" | "warning";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
  status?: string;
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
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

type UserResponse = {
  success?: boolean;
  data?: UserProfile;
};

type DocumentResponse = {
  success?: boolean;
  data?: DocumentData;
};

type SupportResponse = {
  message?: string;
  ticket?: {
    id?: string;
    status?: string;
  };
};

const navItems = [
  {
    label: "Investment Portfolio",
    href: "/investment",
    icon: Wallet,
  },
  {
    label: "Messaging Hub",
    href: "/messages",
    icon: MessageCircle,
    active: true,
  },
  {
    label: "Governance Center",
    href: "/regional-legal-monitoring",
    icon: Gavel,
  },
  {
    label: "Security Settings",
    href: "/security",
    icon: ShieldCheck,
  },
  {
    label: "Support",
    href: "/help",
    icon: CircleHelp,
  },
];

export default function SecureConversationDetail() {
  const [searchParams] = useSearchParams();
  const documentId = searchParams.get("documentId");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{
    message: string;
    type: NoticeType;
  } | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [documentData, setDocumentData] = useState<DocumentData | null>(null);

  const [loadingDocument, setLoadingDocument] = useState(false);
  const [escalating, setEscalating] = useState(false);

  const showNotice = (
    message: string,
    type: NoticeType = "info",
  ) => {
    setNotice({ message, type });

    window.setTimeout(() => {
      setNotice(null);
    }, 3200);
  };

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      try {
        const [userResponse, notificationResponse] =
          await Promise.all([
            api<UserResponse>("/user/fetch-user"),
            api<NotificationItem[]>("/notification/my-notifications"),
          ]);

        if (!mounted) {
          return;
        }

        setUser(userResponse?.data ?? null);
        setNotifications(
          Array.isArray(notificationResponse)
            ? notificationResponse
            : [],
        );
      } catch (error) {
        console.error(
          "Failed to load secure conversation data:",
          error,
        );
      }
    };

    void loadPageData();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!documentId) {
      return;
    }

    let mounted = true;

    const loadDocument = async () => {
      setLoadingDocument(true);

      try {
        const response = await api<DocumentResponse>(
          `/document-vault/${encodeURIComponent(documentId)}`,
        );

        if (!mounted) {
          return;
        }

        setDocumentData(response?.data ?? null);
      } catch (error) {
        console.error(
          "Failed to load secure document:",
          error,
        );

        if (mounted) {
          showNotice(
            "Unable to load the secure document details.",
            "warning",
          );
        }
      } finally {
        if (mounted) {
          setLoadingDocument(false);
        }
      }
    };

    void loadDocument();

    return () => {
      mounted = false;
    };
  }, [documentId]);

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const displayFirstName =
    user?.first_name?.trim() || "Verified";

  const displayLastName =
    user?.last_name?.trim() || "Account";

  const displayName = `${displayFirstName} ${displayLastName}`;

  const avatarUrl = user?.avatar || null;

  const documentName =
    documentData?.document_name ||
    "Deed_Addendum_B_Draft.pdf";

  const documentUrl = documentData?.document_url;

  const documentStatus =
    documentData?.is_verified === true
      ? "Verified"
      : "Pending Signature";

  const handleDownload = async () => {
    if (!documentId || !documentUrl) {
      showNotice(
        "The secure document file is not available yet.",
        "warning",
      );
      return;
    }

    try {
      const response = await fetch(documentUrl);

      if (!response.ok) {
        throw new Error(
          `Document download failed with status ${response.status}`,
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = documentName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);

      showNotice(
        "Document downloaded successfully.",
        "success",
      );
    } catch (error) {
      console.error(
        "Failed to download secure document:",
        error,
      );

      showNotice(
        "Unable to download the secure document.",
        "warning",
      );
    }
  };

  const handleReply = () => {
    showNotice(
      "Secure messaging is not available through the current backend API.",
      "info",
    );
  };

  const handleEscalate = async () => {
    if (escalating) {
      return;
    }

    if (!user?.email) {
      showNotice(
        "Your account email could not be loaded. Please try again.",
        "warning",
      );
      return;
    }

    setEscalating(true);

    try {
      const response = await api<SupportResponse>(
        "/support/new-ticket",
        {
          method: "POST",
          body: JSON.stringify({
            email: user.email,
            issue_title:
              "Legal escalation - Fractional Deed Verification - Asset 49B",
            issue_description:
              "The user requested legal escalation regarding the pending verification and countersigned deed for Asset 49B, reference FRAC-8829-A.",
          }),
        },
      );

      showNotice(
        response?.message ||
          "Legal escalation request has been created.",
        "success",
      );
    } catch (error) {
      console.error(
        "Failed to create legal escalation ticket:",
        error,
      );

      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to create the legal escalation ticket.",
        "warning",
      );
    } finally {
      setEscalating(false);
    }
  };

  const handleSign = () => {
    if (documentData?.is_verified) {
      showNotice(
        "The document has been verified. A digital-signature API is not available in the current backend.",
        "info",
      );
      return;
    }

    showNotice(
      "Document signing is not available through the current backend API.",
      "info",
    );
  };

  const handleNotifications = async () => {
    try {
      const response = await api<NotificationItem[]>(
        "/notification/my-notifications",
      );

      const nextNotifications = Array.isArray(response)
        ? response
        : [];

      setNotifications(nextNotifications);

      const unreadCount = nextNotifications.filter(
        (notification) => !notification.is_read,
      ).length;

      showNotice(
        unreadCount > 0
          ? `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.`
          : "You have no new security notifications.",
        unreadCount > 0 ? "info" : "success",
      );
    } catch (error) {
      console.error(
        "Failed to load notifications:",
        error,
      );

      showNotice(
        "Unable to load your notifications.",
        "warning",
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] antialiased">
      {notice && (
        <div
          className={`fixed right-4 top-4 z-[100] flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : notice.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-[#c2c6d2] bg-white text-[#00366c]"
          }`}
          role="status"
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : notice.type === "warning" ? (
            <AlertTriangle className="h-5 w-5 shrink-0" />
          ) : (
            <Lock className="h-5 w-5 shrink-0" />
          )}

          <span>{notice.message}</span>

          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-auto rounded-full p-1 hover:bg-black/5"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[90] md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-[#001b3c]/35"
          />

          <aside className="relative flex h-full w-[min(84vw,320px)] flex-col border-r border-[#c2c6d2] bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>

                <div>
                  <p className="font-bold text-[#00366c]">
                    Institutional Access
                  </p>
                  <p className="text-xs text-[#424751]">
                    Verified Investor
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full p-2 text-[#424751] hover:bg-[#e6e8eb]"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      item.active
                        ? "bg-[#0b4d91] text-white"
                        : "text-[#424751] hover:bg-[#f2f4f7]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="rounded-xl bg-[#f2f4f7] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound className="h-5 w-5" />
                  )}
                </div>

                <div>
                  <p className="text-sm font-bold">
                    {displayName}
                  </p>
                  <p className="text-xs text-[#737782]">
                    Secure access enabled
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      <aside className="fixed left-0 top-0 z-50 hidden h-screen w-80 flex-col border-r border-[#c2c6d2] bg-white p-6 md:flex">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c] text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>

          <div>
            <p className="text-lg font-bold text-[#00366c]">
              Institutional Access
            </p>
            <p className="text-xs font-medium text-[#424751]">
              Verified Investor • v2.4.0
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                to={item.href}
                className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  item.active
                    ? "bg-[#0b4d91] text-white shadow-sm"
                    : "text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>

                {!item.active && (
                  <ChevronRight className="ml-auto h-4 w-4 opacity-0 transition group-hover:opacity-100" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-5 w-5" />
              )}
            </div>

            <div>
              <p className="text-sm font-bold text-[#191c1e]">
                {displayName}
              </p>
              <p className="text-xs text-[#737782]">
                {user?.status === "active"
                  ? "Verified Account"
                  : "Account"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#00366c]">
            <Lock className="h-3.5 w-3.5" />
            End-to-end secure messaging
          </div>
        </div>
      </aside>

      <main className="min-h-screen md:ml-80">
        <header className="sticky top-0 z-40 flex h-[72px] items-center justify-between border-b border-[#c2c6d2] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-full p-2 text-[#424751] hover:bg-[#e6e8eb] md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2 text-lg font-bold text-[#00366c] sm:text-xl"
            >
              <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
              DomyHeritage
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={handleNotifications}
              className="relative rounded-full p-2 text-[#424751] hover:bg-[#e6e8eb]"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#ba1a1a]" />
              )}
            </button>

            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#e6e8eb] text-[#00366c]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-4 w-4" />
              )}
            </div>
          </div>
        </header>

        <section className="px-4 py-5 pb-36 sm:px-6 sm:py-7 lg:px-10">
          <div className="mx-auto max-w-5xl">
            <Link
              to="/messages"
              className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Messaging Hub
            </Link>

            <div className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#e6e8eb] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#424751]">
                      Reference: FRAC-8829-A
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffc641]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#795900]">
                      <Lock className="h-3.5 w-3.5" />
                      High Security
                    </span>
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight text-[#191c1e] sm:text-3xl">
                    Fractional Deed Verification - Asset 49B
                  </h1>

                  <p className="mt-2 text-sm text-[#737782]">
                    Started Oct 24, 2023 • Compliance Department
                  </p>
                </div>

                <div className="flex items-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-[#d5e3ff] font-bold text-[#00366c] shadow-sm">
                    {displayFirstName.charAt(0).toUpperCase()}
                  </div>

                  <div className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-[#0b4d91] text-xs font-bold text-white shadow-sm">
                    CO
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="flex w-full flex-col items-end">
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-xs text-[#737782]">
                    Oct 24, 09:15 AM
                  </span>

                  <span className="text-sm font-bold text-[#00366c]">
                    You
                  </span>
                </div>

                <div className="max-w-[92%] rounded-2xl rounded-tr-sm bg-[#00366c] p-4 text-white shadow-sm sm:max-w-[75%] sm:p-5">
                  <p className="text-sm leading-6 sm:text-base">
                    Good morning. I am writing to request the final
                    verification documentation for my recent fractional
                    acquisition of Asset 49B. I require the countersigned deed
                    to proceed with my internal auditing.
                  </p>
                </div>
              </div>

              <div className="flex justify-center">
                <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#e6e8eb] px-4 py-2 text-center text-xs font-semibold text-[#424751]">
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                  Document requested by User
                </div>
              </div>

              <div className="flex w-full flex-col items-start">
                <div className="mb-2 flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-bold text-[#191c1e]">
                    Sarah Jenkins (Compliance)
                  </span>

                  <span className="text-xs text-[#737782]">
                    Oct 24, 11:30 AM
                  </span>
                </div>

                <div className="max-w-[94%] rounded-2xl rounded-tl-sm border border-[#c2c6d2] bg-white p-4 shadow-sm sm:max-w-[78%] sm:p-5">
                  <p className="text-sm leading-6 text-[#191c1e] sm:text-base">
                    Good morning. I have reviewed the request. The preliminary
                    verification is complete. However, before releasing the
                    final countersigned deed, we require a secondary
                    authorization signature confirming the updated terms
                    regarding the custody fee schedule outlined in Addendum B.
                  </p>

                  <div className="mt-5 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#ffdad6] text-[#ba1a1a]">
                          <FileText className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#191c1e]">
                            {documentName}
                          </p>

                          <p className="mt-0.5 text-xs text-[#737782]">
                            {loadingDocument
                              ? "Loading document..."
                              : `1.2 MB • ${documentStatus}`}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleDownload}
                        disabled={loadingDocument}
                        className="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#00366c] hover:bg-[#e6e8eb] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        <span className="sm:hidden">Download</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mx-auto flex w-full max-w-2xl items-center gap-3 rounded-xl border border-[#d5e3ff] bg-[#f0f5ff] p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c]">
                  <ShieldCheck className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-[#00366c]">
                    Secure conversation
                  </p>

                  <p className="mt-0.5 text-xs leading-5 text-[#424751]">
                    This thread is protected as an institutional compliance
                    record. Verify document details before signing.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="fixed bottom-16 left-0 right-0 z-40 border-t border-[#c2c6d2] bg-white/95 p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] backdrop-blur md:bottom-0 md:left-80 md:p-5">
          <div className="mx-auto flex max-w-5xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="text-center md:text-left">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#737782]">
                Action Required
              </span>

              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#191c1e] sm:text-sm">
                <AlertTriangle className="h-4 w-4 text-[#795900]" />
                Awaiting your signature on Addendum B
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-end">
              <button
                type="button"
                onClick={handleEscalate}
                disabled={escalating}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#737782] px-3 py-2.5 text-xs font-bold text-[#424751] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
              >
                <Gavel className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {escalating ? "Sending..." : "Escalate"}
                </span>
                <span className="sm:hidden">
                  {escalating ? "..." : "Legal"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleReply}
                className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#00366c] px-3 py-2.5 text-xs font-bold text-[#00366c] transition hover:bg-[#00366c]/5 sm:px-4 sm:text-sm"
              >
                <Reply className="h-4 w-4" />
                Reply
              </button>

              <button
                type="button"
                onClick={handleSign}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#d4a017] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#c29215] sm:px-5 sm:text-sm"
              >
                <FileSignature className="h-4 w-4" />
                <span className="hidden sm:inline">
                  Sign Document
                </span>
                <span className="sm:hidden">Sign</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
