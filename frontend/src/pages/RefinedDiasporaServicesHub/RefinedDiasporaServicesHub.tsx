import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  Gavel,
  Globe2,
  Home,
  Landmark,
  Loader2,
  Menu,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type ServiceCardProps = {
  icon: typeof Gavel;
  title: string;
  description: string;
  href: string;
  accent?: "blue" | "gold";
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
};

type UserProperty = {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
};

type WalletData = {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
  };
  escrow?: Record<string, unknown>;
};

type Notification = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type DocumentItem = {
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
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: Array<{
    id?: string;
    document_type?: string;
    status?: string;
    created_at?: string;
  }>;
};

type SupportTicket = {
  id?: string;
  email?: string;
  issue_title?: string;
  issue_description?: string;
  user_id?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
};

function unwrap<T>(response: unknown): T | undefined {
  if (!response || typeof response !== "object") {
    return undefined;
  }

  const value = response as ApiEnvelope<T>;

  if (
    value.data &&
    typeof value.data === "object" &&
    value.data !== null &&
    "data" in (value.data as object)
  ) {
    return (
      (value.data as { data?: T }).data ??
      value.data
    );
  }

  return value.data;
}

function ServiceCard({
  icon: Icon,
  title,
  description,
  href,
  accent = "blue",
}: ServiceCardProps) {
  return (
    <Link
      to={href}
      className="group rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)] transition-all hover:-translate-y-0.5 hover:border-[#0b4d91]/20 hover:shadow-[0_16px_35px_rgba(11,77,145,0.09)]"
    >
      <div
        className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${
          accent === "gold"
            ? "bg-[#ffc641]/15 text-[#795900]"
            : "bg-[#0b4d91]/10 text-[#0b4d91]"
        }`}
      >
        <Icon size={21} />
      </div>

      <h3 className="text-base font-bold text-[#191c1e]">
        {title}
      </h3>

      <p className="mt-2 min-h-[48px] text-sm leading-6 text-[#5d6470]">
        {description}
      </p>

      <div
        className={`mt-5 flex items-center gap-1 text-sm font-bold ${
          accent === "gold"
            ? "text-[#795900]"
            : "text-[#0b4d91]"
        }`}
      >
        Explore service
        <ChevronRight
          size={16}
          className="transition-transform group-hover:translate-x-1"
        />
      </div>
    </Link>
  );
}

function RefinedDiasporaServicesHub() {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [properties, setProperties] = useState<UserProperty[]>([]);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(
    [],
  );

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportTitle, setSupportTitle] = useState(
    "Diaspora Concierge Request",
  );
  const [supportDescription, setSupportDescription] = useState("");

  const notify = useCallback((message: string) => {
    setNotice(message);

    window.setTimeout(() => {
      setNotice("");
    }, 2800);
  }, []);

  const loadData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [
          profileResponse,
          propertiesResponse,
          walletResponse,
          transactionsResponse,
          notificationsResponse,
          documentsResponse,
          verificationResponse,
          supportResponse,
        ] = await Promise.allSettled([
          api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
          api<ApiEnvelope<unknown>>("/user/my-properties"),
          api<ApiEnvelope<WalletData>>("/user/my-wallet"),
          api<ApiEnvelope<Transaction[]>>("/user/my-transactions"),
          api<Notification[]>("/notification/my-notifications"),
          api<ApiEnvelope<unknown>>("/document-vault/my-documents"),
          api<VerificationStatus>("/verification/my-status"),
          api<unknown>(
            "/support/my-support?page=1&limit=10&order=desc",
          ),
        ]);

        if (profileResponse.status === "fulfilled") {
          const data = unwrap<UserProfile>(profileResponse.value);

          if (data) {
            setProfile(data);
          }
        }

        if (propertiesResponse.status === "fulfilled") {
          const data = unwrap<unknown>(propertiesResponse.value);

          if (Array.isArray(data)) {
            setProperties(data as UserProperty[]);
          } else if (
            data &&
            typeof data === "object" &&
            "data" in data
          ) {
            const nested = (data as { data?: unknown }).data;

            if (Array.isArray(nested)) {
              setProperties(nested as UserProperty[]);
            }
          }
        }

        if (walletResponse.status === "fulfilled") {
          const data = unwrap<WalletData>(walletResponse.value);

          if (data) {
            setWallet(data);
          }
        }

        if (transactionsResponse.status === "fulfilled") {
          const data = unwrap<unknown>(transactionsResponse.value);

          if (Array.isArray(data)) {
            setTransactions(data as Transaction[]);
          } else if (
            data &&
            typeof data === "object" &&
            "data" in data
          ) {
            const nested = (data as { data?: unknown }).data;

            if (Array.isArray(nested)) {
              setTransactions(nested as Transaction[]);
            }
          }
        }

        if (notificationsResponse.status === "fulfilled") {
          const response = notificationsResponse.value;

          if (Array.isArray(response)) {
            setNotifications(response);
          } else {
            const data = unwrap<unknown>(response);

            if (Array.isArray(data)) {
              setNotifications(data as Notification[]);
            }
          }
        }

        if (documentsResponse.status === "fulfilled") {
          const data = unwrap<unknown>(documentsResponse.value);

          if (Array.isArray(data)) {
            setDocuments(data as DocumentItem[]);
          } else if (
            data &&
            typeof data === "object" &&
            "data" in data
          ) {
            const nested = (data as { data?: unknown }).data;

            if (Array.isArray(nested)) {
              setDocuments(nested as DocumentItem[]);
            }
          }
        }

        if (verificationResponse.status === "fulfilled") {
          const data = verificationResponse.value;

          if (data && typeof data === "object") {
            setVerification(data as VerificationStatus);
          }
        }

        if (supportResponse.status === "fulfilled") {
          const response = supportResponse.value;

          if (
            response &&
            typeof response === "object" &&
            "data" in response
          ) {
            const outerData = (response as { data?: unknown }).data;

            if (
              outerData &&
              typeof outerData === "object" &&
              "data" in outerData
            ) {
              const tickets = (outerData as { data?: unknown }).data;

              if (Array.isArray(tickets)) {
                setSupportTickets(tickets as SupportTicket[]);
              }
            } else if (Array.isArray(outerData)) {
              setSupportTickets(
                outerData as SupportTicket[],
              );
            }
          } else if (Array.isArray(response)) {
            setSupportTickets(response as SupportTicket[]);
          }
        }
      } catch {
        notify(
          "Some dashboard information could not be loaded.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const displayName = useMemo(() => {
    const name = profile?.first_name?.trim();

    return name || "there";
  }, [profile]);

  const fullName = useMemo(() => {
    const value = [
      profile?.first_name,
      profile?.last_name,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    return value || "DomyHeritage Member";
  }, [profile]);

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) => !notification.is_read,
      ).length,
    [notifications],
  );

  const activeProperties = properties.length;

  const openRequests = useMemo(
    () =>
      supportTickets.filter(
        (ticket) =>
          String(ticket.status || "").toLowerCase() ===
            "open" ||
          String(ticket.status || "").toLowerCase() ===
            "pending",
      ).length,
    [supportTickets],
  );

  const walletBalance = Number(wallet?.balance ?? 0);

  const walletCurrency = wallet?.currency || "NGN";

  const formatMoney = (
    value: number,
    currency = "NGN",
  ) => {
    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `${currency} ${value.toLocaleString()}`;
    }
  };

  const formatDate = (value?: string) => {
    if (!value) {
      return "Recently";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Recently";
    }

    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  };

  const primaryProperty = properties[0];

  const latestTransaction = transactions[0];

  const latestDocument = documents[0];

  const verifiedDocuments = documents.filter(
    (document) => document.is_verified,
  ).length;

  const documentVerificationPercentage =
    documents.length > 0
      ? Math.round(
          (verifiedDocuments / documents.length) * 100,
        )
      : verification?.is_verified
        ? 100
        : 0;

  const mortgageStatus =
    latestTransaction?.status ||
    verification?.kyc_status ||
    "Not started";

  const mortgagePropertyName =
    latestTransaction?.property?.property_title ||
    primaryProperty?.property_title ||
    "Property application";

  const mortgageProgress = useMemo(() => {
    const status = String(
      mortgageStatus,
    ).toLowerCase();

    if (
      status.includes("complete") ||
      status.includes("success") ||
      status.includes("paid")
    ) {
      return 100;
    }

    if (
      status.includes("approve") ||
      status.includes("processing")
    ) {
      return 75;
    }

    if (
      status.includes("pending") ||
      status.includes("review") ||
      status.includes("submitted")
    ) {
      return 60;
    }

    return 25;
  }, [mortgageStatus]);

  const markNotificationRead = async (
    notification: Notification,
  ) => {
    if (!notification.id || notification.is_read) {
      return;
    }

    try {
      await api(
        `/notification/${notification.id}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? {
                ...item,
                is_read: true,
              }
            : item,
        ),
      );
    } catch {
      notify("Unable to mark notification as read.");
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: true,
        })),
      );

      notify("All notifications marked as read.");
    } catch {
      notify(
        "Unable to mark all notifications as read.",
      );
    }
  };

  const submitSupportTicket = async () => {
    const description = supportDescription.trim();

    if (!description) {
      notify("Please describe what you need help with.");
      return;
    }

    setSupportSubmitting(true);

    try {
      const response = await api<{
        message?: string;
        ticket?: SupportTicket;
      }>("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email: profile?.email || "",
          issue_title:
            supportTitle.trim() ||
            "Diaspora Concierge Request",
          issue_description: description,
        }),
      });

      if (response?.ticket) {
        setSupportTickets((current) => [
          response.ticket as SupportTicket,
          ...current,
        ]);
      }

      setSupportDescription("");
      setSupportOpen(false);

      notify(
        "Your concierge request has been submitted.",
      );

      await loadData(true);
    } catch {
      notify(
        "Unable to submit the concierge request.",
      );
    } finally {
      setSupportSubmitting(false);
    }
  };

  const openConcierge = (
    title = "Diaspora Concierge Request",
  ) => {
    setSupportTitle(title);
    setSupportDescription("");
    setSupportOpen(true);
  };

  const handleRefresh = () => {
    void loadData(true);
  };

  const handleNotificationClick = async () => {
    if (unreadNotifications > 0) {
      await markAllNotificationsRead();
    }

    navigate("/notifications");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fa]">
        <div className="flex flex-col items-center gap-3">
          <Loader2
            className="animate-spin text-[#0b4d91]"
            size={32}
          />
          <p className="text-sm font-semibold text-[#5d6470]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa] pb-24 text-[#191c1e] md:pb-8">
      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#e2e8f0] bg-white/95 shadow-sm backdrop-blur md:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <button
            type="button"
            onClick={() =>
              setMenuOpen((value) => !value)
            }
            aria-label={
              menuOpen ? "Close menu" : "Open menu"
            }
            className="rounded-full p-2 text-[#0b4d91] transition hover:bg-[#f2f4f7]"
          >
            {menuOpen ? (
              <X size={21} />
            ) : (
              <Menu size={21} />
            )}
          </button>

          <Link
            to="/"
            className="flex items-center gap-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#ffc641] bg-[#0b4d91] text-white">
              <Home size={18} />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#0b4d91]">
              DomyHeritage
            </span>
          </Link>

          <button
            type="button"
            onClick={() =>
              void handleNotificationClick()
            }
            aria-label="Notifications"
            className="relative rounded-full p-2 text-[#424751] hover:bg-[#f2f4f7]"
          >
            <Bell size={20} />

            {unreadNotifications > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[8px] font-extrabold text-[#4c3800]">
                {unreadNotifications > 9
                  ? "9+"
                  : unreadNotifications}
              </span>
            )}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-[#e2e8f0] bg-white px-4 py-4 shadow-lg">
            <nav className="space-y-1">
              {[
                ["/", "Dashboard", Home],
                [
                  "/diaspora-services",
                  "Diaspora Services",
                  Globe2,
                ],
                ["/investment", "Investments", Landmark],
                ["/properties", "Property Portfolio", Building2],
                ["/shared-documents", "Documents", FileCheck2],
                ["/profile", "Profile", UserRound],
              ].map(([href, label, Icon]) => {
                const NavIcon = Icon as typeof Home;

                return (
                  <Link
                    key={String(href)}
                    to={String(href)}
                    onClick={() =>
                      setMenuOpen(false)
                    }
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
                  >
                    <NavIcon size={18} />
                    {String(label)}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-[#e2e8f0] bg-white px-5 py-6 shadow-sm lg:flex">
        <Link
          to="/"
          className="mb-8 flex items-center gap-3 px-2"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#ffc641] bg-[#0b4d91] text-white">
            <Home size={21} />
          </span>

          <div>
            <p className="text-xl font-extrabold tracking-tight text-[#0b4d91]">
              DomyHeritage
            </p>
            <p className="text-xs font-medium text-[#737782]">
              Diaspora Services
            </p>
          </div>
        </Link>

        <div className="mb-7 rounded-2xl bg-[#f7f9fc] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#ffc641] bg-[#0b4d91] text-white">
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound size={20} />
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#191c1e]">
                {fullName}
              </p>

              <p className="truncate text-xs text-[#737782]">
                {profile?.role || "Diaspora Member"}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#795900]">
            <CheckCircle2 size={14} />
            {profile?.is_verified
              ? "Verified account"
              : "Verification pending"}
          </div>
        </div>

        <nav className="space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl bg-[#0b4d91]/10 px-4 py-3 text-sm font-bold text-[#0b4d91]"
          >
            <Home size={19} />
            Dashboard
          </Link>

          <Link
            to="/diaspora-services"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
          >
            <Globe2 size={19} />
            Diaspora Services
          </Link>

          <Link
            to="/investment"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
          >
            <Landmark size={19} />
            Investments
          </Link>

          <Link
            to="/properties"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
          >
            <Building2 size={19} />
            Property Portfolio
          </Link>

          <Link
            to="/shared-documents"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
          >
            <FileCheck2 size={19} />
            Documents
          </Link>

          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#0b4d91]"
          >
            <UserRound size={19} />
            Profile
          </Link>
        </nav>

        <div className="mt-auto rounded-2xl bg-[#0b4d91] p-4 text-white">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
            <CircleHelp size={18} />
          </div>

          <p className="text-sm font-bold">
            Need assistance?
          </p>

          <p className="mt-1 text-xs leading-5 text-white/75">
            Connect with your dedicated Diaspora Concierge.
          </p>

          <button
            type="button"
            onClick={() =>
              openConcierge("Diaspora Concierge Request")
            }
            className="mt-4 w-full rounded-lg bg-[#ffc641] px-3 py-2.5 text-xs font-extrabold text-[#4c3800] transition hover:bg-[#f6be39]"
          >
            Contact Concierge
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="pt-16 lg:ml-72 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Desktop top bar */}
          <div className="mb-8 hidden items-center justify-between lg:flex">
            <div>
              <p className="text-sm font-semibold text-[#737782]">
                Diaspora Services
              </p>

              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#191c1e]">
                Your global property command centre
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRefresh}
                aria-label="Refresh dashboard"
                className="rounded-xl border border-[#e2e8f0] bg-white p-3 text-[#424751] shadow-sm hover:text-[#0b4d91]"
              >
                <RefreshCw
                  size={19}
                  className={
                    refreshing
                      ? "animate-spin"
                      : ""
                  }
                />
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleNotificationClick()
                }
                className="relative rounded-xl border border-[#e2e8f0] bg-white p-3 text-[#424751] shadow-sm hover:text-[#0b4d91]"
              >
                <Bell size={19} />

                {unreadNotifications > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[8px] font-extrabold text-[#4c3800]">
                    {unreadNotifications > 9
                      ? "9+"
                      : unreadNotifications}
                  </span>
                )}
              </button>

              <Link
                to="/profile"
                className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 shadow-sm"
              >
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-white">
                  {profile?.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound size={17} />
                  )}
                </span>

                <div>
                  <p className="text-xs font-bold text-[#191c1e]">
                    {displayName}
                  </p>

                  <p className="text-[11px] text-[#737782]">
                    {profile?.is_verified
                      ? "Verified Member"
                      : "Member"}
                  </p>
                </div>
              </Link>
            </div>
          </div>

          {/* Mobile welcome */}
          <section className="mb-6 mt-4 flex items-start justify-between gap-4 lg:hidden">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                Diaspora Premium
              </p>

              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#191c1e]">
                Welcome back, {displayName}.
              </h1>

              <p className="mt-1 text-sm text-[#737782]">
                Manage your property journey from anywhere.
              </p>
            </div>

            <span className="mt-1 flex shrink-0 items-center gap-1 rounded-full border border-[#ffc641] bg-[#fffaf0] px-2.5 py-1 text-[11px] font-bold text-[#795900]">
              <CheckCircle2 size={13} />
              {profile?.is_verified
                ? "Verified"
                : "Pending"}
            </span>
          </section>

          {/* Hero */}
          <section className="relative overflow-hidden rounded-3xl bg-[#00366c] px-5 py-7 text-white shadow-[0_20px_45px_rgba(0,54,108,0.16)] sm:px-8 sm:py-9">
            <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#0b4d91] opacity-60 blur-2xl" />
            <div className="absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-[#ffc641]/10 blur-3xl" />

            <div className="relative max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#d5e3ff]">
                <Globe2 size={14} />
                Built for Nigerians abroad
              </div>

              <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                Everything you need to manage home from anywhere.
              </h2>

              <p className="mt-4 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">
                Access trusted property services, mortgage support,
                legal assistance, project monitoring and secure payments
                through one connected diaspora hub.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/diaspora-services"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-extrabold text-[#4c3800] transition hover:bg-[#f6be39]"
                >
                  Explore services
                  <ArrowRight size={17} />
                </Link>

                <Link
                  to="/properties"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  View property portfolio
                  <Building2 size={17} />
                </Link>
              </div>
            </div>
          </section>

          {/* Snapshot */}
          <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "Active property",
                value: String(activeProperties).padStart(
                  2,
                  "0",
                ),
                icon: Building2,
              },
              {
                label: "Open requests",
                value: String(openRequests).padStart(
                  2,
                  "0",
                ),
                icon: FileCheck2,
              },
              {
                label: "Wallet balance",
                value: formatMoney(
                  walletBalance,
                  walletCurrency,
                ),
                icon: Wallet,
              },
              {
                label: "Verified assets",
                value: `${documentVerificationPercentage}%`,
                icon: ShieldCheck,
              },
            ].map(
              ({
                label,
                value,
                icon: Icon,
              }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_20px_rgba(11,77,145,0.04)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b4d91]/10 text-[#0b4d91]">
                      <Icon size={16} />
                    </span>

                    <span className="max-w-[70%] truncate text-right text-lg font-extrabold text-[#0b4d91]">
                      {value}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-semibold text-[#737782]">
                    {label}
                  </p>
                </div>
              ),
            )}
          </section>

          {/* Mortgage / application tracker */}
          <section className="mt-8 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)] sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#0b4d91]">
                  <Landmark size={21} />
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#737782]">
                    Property application
                  </p>

                  <h2 className="mt-1 text-lg font-extrabold text-[#191c1e]">
                    {mortgagePropertyName}
                  </h2>
                </div>
              </div>

              <span className="w-fit rounded-full bg-[#ffc641] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#4c3800]">
                {String(mortgageStatus).replace(
                  /_/g,
                  " ",
                )}
              </span>
            </div>

            <div className="mt-6">
              <div className="flex justify-between text-[11px] font-semibold text-[#737782]">
                <span
                  className={
                    mortgageProgress >= 25
                      ? "text-[#0b4d91]"
                      : ""
                  }
                >
                  Submitted
                </span>

                <span
                  className={
                    mortgageProgress >= 60
                      ? "text-[#0b4d91]"
                      : ""
                  }
                >
                  Underwriting
                </span>

                <span
                  className={
                    mortgageProgress >= 100
                      ? "text-[#0b4d91]"
                      : ""
                  }
                >
                  Approval
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                <div
                  className="relative h-full rounded-full bg-[#0b4d91] transition-all"
                  style={{
                    width: `${mortgageProgress}%`,
                  }}
                >
                  <span className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-white bg-[#ffc641] shadow-sm" />
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 rounded-xl bg-[#f7f9fc] p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-2xl text-sm leading-6 text-[#424751]">
                  {latestTransaction
                    ? `Latest transaction ${latestTransaction.reference || latestTransaction.id || ""} was recorded ${formatDate(latestTransaction.created_at)}.`
                    : verification?.kyc_status
                      ? `Your current verification status is ${String(
                          verification.kyc_status,
                        ).replace(/_/g, " ")}.`
                      : "No current application activity has been returned by the available account APIs."}
                </p>

                <Link
                  to="/transactions"
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#0b4d91]"
                >
                  View application
                  <ChevronRight size={16} />
                </Link>
              </div>
            </div>
          </section>

          {/* Services */}
          <section className="mt-8">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                  Concierge services
                </p>

                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#191c1e]">
                  Manage your interests in Nigeria
                </h2>
              </div>

              <Link
                to="/diaspora-services"
                className="hidden items-center gap-1 text-sm font-bold text-[#0b4d91] sm:flex"
              >
                View all
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <ServiceCard
                icon={Gavel}
                title="Legal Concierge"
                description="Coordinate title verification, power of attorney and trusted legal documentation."
                href="/shared-documents"
              />

              <ServiceCard
                icon={Building2}
                title="Property Monitoring"
                description="Follow construction milestones, site updates and property activity remotely."
                href="/properties"
              />

              <ServiceCard
                icon={Landmark}
                title="Mortgage Assistance"
                description="Get guided support for financing, documentation and diaspora mortgage applications."
                href="/payment"
                accent="gold"
              />

              <ServiceCard
                icon={Wallet}
                title="Repatriation Wallet"
                description="Review your wallet and transaction activity for property-related payments."
                href="/wallet"
                accent="gold"
              />
            </div>
          </section>

          {/* Property monitoring + wallet */}
          <section className="mt-8 grid gap-5 lg:grid-cols-3">
            <Link
              to="/properties"
              className="group overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_10px_25px_rgba(11,77,145,0.05)] lg:col-span-2"
            >
              <div className="relative h-48 overflow-hidden bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#6d8db2] sm:h-56">
                {primaryProperty?.images?.[0] && (
                  <img
                    src={
                      primaryProperty.images[0]
                        .image_url ||
                      primaryProperty.images[0].url ||
                      ""
                    }
                    alt={
                      primaryProperty.property_title ||
                      "Property"
                    }
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                )}

                <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.16)_1px,transparent_1px)] [background-size:34px_34px]" />

                <div className="absolute bottom-5 left-5 right-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffc641] px-3 py-1 text-[11px] font-extrabold text-[#4c3800]">
                    <CheckCircle2 size={13} />
                    {primaryProperty?.is_verified
                      ? "Verified property"
                      : "Property portfolio"}
                  </span>

                  <h3 className="mt-3 text-xl font-extrabold text-white">
                    {primaryProperty?.property_title ||
                      "Your property portfolio"}
                  </h3>

                  <p className="mt-1 text-sm text-white/75">
                    {primaryProperty
                      ? `${primaryProperty.city || ""}${
                          primaryProperty.state
                            ? `, ${primaryProperty.state}`
                            : ""
                        }`
                      : "Your listed properties will appear here."}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold text-[#737782]">
                    Properties
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#191c1e]">
                    {properties.length}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#737782]">
                    Documents
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#191c1e]">
                    {documents.length}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#737782]">
                    Verification
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#191c1e]">
                    {verification?.kyc_status
                      ? String(
                          verification.kyc_status,
                        ).replace(/_/g, " ")
                      : "Not started"}
                  </p>
                </div>
              </div>
            </Link>

            <div className="rounded-2xl bg-[#0b4d91] p-5 text-white shadow-[0_15px_30px_rgba(11,77,145,0.12)]">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <Wallet size={20} />
                </span>

                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                    wallet?.is_active
                      ? "bg-[#ffc641] text-[#4c3800]"
                      : "bg-white/15 text-white"
                  }`}
                >
                  {wallet?.is_active
                    ? "Active"
                    : "Inactive"}
                </span>
              </div>

              <p className="mt-7 text-xs font-semibold text-white/65">
                Repatriation wallet
              </p>

              <p className="mt-1 text-3xl font-extrabold tracking-tight">
                {formatMoney(
                  walletBalance,
                  walletCurrency,
                )}
              </p>

              <p className="mt-2 text-xs text-white/65">
                Available wallet balance
              </p>

              <Link
                to="/wallet"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-4 py-3 text-sm font-extrabold text-[#4c3800] transition hover:bg-[#f6be39]"
              >
                Manage wallet
                <ArrowRight size={17} />
              </Link>

              <Link
                to="/transactions"
                className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                View transactions
                <ChevronRight size={16} />
              </Link>
            </div>
          </section>

          {/* Legal and secure payments */}
          <section className="mt-8 grid gap-5 md:grid-cols-3">
            <Link
              to="/shared-documents"
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)] transition hover:border-[#0b4d91]/20"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#0b4d91]">
                <ShieldCheck size={20} />
              </span>

              <h3 className="mt-4 text-base font-extrabold">
                Protected transactions
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#5d6470]">
                Your property and payment activity is organized
                within DomyHeritage account workflows.
              </p>
            </Link>

            <Link
              to="/shared-documents"
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)] transition hover:border-[#0b4d91]/20"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffc641]/20 text-[#795900]">
                <FileCheck2 size={20} />
              </span>

              <h3 className="mt-4 text-base font-extrabold">
                Document readiness
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#5d6470]">
                {documents.length > 0
                  ? `${documents.length} document${
                      documents.length === 1
                        ? ""
                        : "s"
                    } currently in your document vault.`
                  : "Keep deeds, identification, applications and supporting documents organized."}
              </p>
            </Link>

            <button
              type="button"
              onClick={() =>
                navigate("/profile")
              }
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 text-left shadow-[0_10px_25px_rgba(11,77,145,0.05)] transition hover:border-[#0b4d91]/20"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#0b4d91]">
                <Globe2 size={20} />
              </span>

              <h3 className="mt-4 text-base font-extrabold">
                Global access
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#5d6470]">
                Your account profile is available across
                DomyHeritage services wherever you are.
              </p>
            </button>
          </section>

          {/* Document and notification activity */}
          <section className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                    Document vault
                  </p>

                  <h3 className="mt-1 text-lg font-extrabold">
                    Latest document
                  </h3>
                </div>

                <Link
                  to="/shared-documents"
                  className="text-sm font-bold text-[#0b4d91]"
                >
                  View all
                </Link>
              </div>

              {latestDocument ? (
                <div className="mt-5 rounded-xl bg-[#f7f9fc] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#0b4d91]">
                        <FileCheck2 size={18} />
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">
                          {latestDocument.document_name ||
                            "Document"}
                        </p>

                        <p className="mt-1 text-xs text-[#737782]">
                          {latestDocument.document_type ||
                            "Document"}{" "}
                          •{" "}
                          {formatDate(
                            latestDocument.created_at,
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                        latestDocument.is_verified
                          ? "bg-[#e8f7ed] text-[#287a42]"
                          : "bg-[#fff5d8] text-[#795900]"
                      }`}
                    >
                      {latestDocument.is_verified
                        ? "Verified"
                        : "Pending"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-xl bg-[#f7f9fc] p-5 text-sm text-[#737782]">
                  No documents have been returned for your
                  account yet.
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                    Notifications
                  </p>

                  <h3 className="mt-1 text-lg font-extrabold">
                    Recent activity
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void handleNotificationClick()
                  }
                  className="text-sm font-bold text-[#0b4d91]"
                >
                  View all
                </button>
              </div>

              {notifications.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {notifications
                    .slice(0, 3)
                    .map((notification) => (
                      <button
                        key={
                          notification.id ||
                          notification.created_at
                        }
                        type="button"
                        onClick={() =>
                          void markNotificationRead(
                            notification,
                          )
                        }
                        className={`w-full rounded-xl p-3 text-left transition hover:bg-[#f7f9fc] ${
                          notification.is_read
                            ? "bg-white"
                            : "bg-[#f7f9fc]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b4d91]/10 text-[#0b4d91]">
                            <Bell size={15} />
                          </span>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-bold">
                                {notification.title ||
                                  "Notification"}
                              </p>

                              {!notification.is_read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-[#ffc641]" />
                              )}
                            </div>

                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#737782]">
                              {notification.message ||
                                "You have a new notification."}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              ) : (
                <div className="mt-5 rounded-xl bg-[#f7f9fc] p-5 text-sm text-[#737782]">
                  No notifications are currently available.
                </div>
              )}

              {unreadNotifications > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void markAllNotificationsRead()
                  }
                  className="mt-3 text-xs font-bold text-[#0b4d91]"
                >
                  Mark all as read
                </button>
              )}
            </div>
          </section>

          {/* Concierge */}
          <section className="mt-8 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_10px_25px_rgba(11,77,145,0.05)]">
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#ffc641] bg-[#0b4d91] text-white">
                  {profile?.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound size={24} />
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                    Dedicated concierge
                  </p>

                  <h3 className="mt-1 text-lg font-extrabold">
                    Diaspora Support
                  </h3>

                  <p className="mt-1 text-sm text-[#737782]">
                    Submit a support request for property,
                    payment or document assistance.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    openConcierge(
                      "Diaspora Concierge Message",
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4d91] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#00366c]"
                >
                  <MessageCircle size={17} />
                  Message consultant
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openConcierge(
                      "Request a Concierge Call",
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] px-4 py-3 text-sm font-bold text-[#424751] transition hover:bg-[#f7f9fc]"
                >
                  <Phone size={17} />
                  Request a call
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#e2e8f0] bg-white/95 px-2 py-2 shadow-[0_-8px_25px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          {[
            ["/", Home, "Home"],
            ["/properties", Building2, "Property"],
            [
              "/diaspora-services",
              Globe2,
              "Services",
            ],
            ["/wallet", Wallet, "Wallet"],
            ["/profile", UserRound, "Profile"],
          ].map(
            ([href, Icon, label]) => {
              const NavIcon =
                Icon as typeof Home;
              const active =
                label === "Services";

              return (
                <Link
                  key={String(label)}
                  to={String(href)}
                  className={`flex min-w-[58px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-bold ${
                    active
                      ? "text-[#0b4d91]"
                      : "text-[#737782]"
                  }`}
                >
                  <NavIcon size={19} />
                  <span>{String(label)}</span>
                </Link>
              );
            },
          )}
        </div>
      </nav>

      {/* Floating support */}
      <button
        type="button"
        onClick={() =>
          openConcierge("Support Request")
        }
        aria-label="Contact support"
        className="fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#0b4d91] text-white shadow-[0_10px_25px_rgba(11,77,145,0.28)] transition hover:-translate-y-0.5 hover:bg-[#00366c] lg:bottom-6 lg:right-6"
      >
        <MessageCircle size={21} />
      </button>

      {/* Support modal */}
      {supportOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07111f]/55 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-dialog-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                  DomyHeritage Support
                </p>

                <h2
                  id="support-dialog-title"
                  className="mt-1 text-xl font-extrabold text-[#191c1e]"
                >
                  {supportTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSupportOpen(false)
                }
                className="rounded-full p-2 text-[#737782] hover:bg-[#f2f4f7]"
                aria-label="Close support form"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-5">
              <label
                htmlFor="support-description"
                className="text-sm font-bold text-[#424751]"
              >
                How can we help?
              </label>

              <textarea
                id="support-description"
                value={supportDescription}
                onChange={(event) =>
                  setSupportDescription(
                    event.target.value,
                  )
                }
                rows={5}
                placeholder="Describe your property, payment, document or concierge request..."
                className="mt-2 w-full resize-none rounded-xl border border-[#dce2e9] bg-white px-4 py-3 text-sm text-[#191c1e] outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-[#0b4d91]/10"
              />
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() =>
                  setSupportOpen(false)
                }
                className="rounded-xl border border-[#e2e8f0] px-4 py-3 text-sm font-bold text-[#424751] hover:bg-[#f7f9fc]"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={supportSubmitting}
                onClick={() =>
                  void submitSupportTicket()
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4d91] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {supportSubmitting && (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                )}
                Submit request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-36 left-1/2 z-[80] flex w-[calc(100%-32px)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-xl bg-[#191c1e] px-4 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-6 lg:left-auto lg:right-24 lg:translate-x-0"
        >
          <CheckCircle2
            className="shrink-0 text-[#ffc641]"
            size={18}
          />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}

export default RefinedDiasporaServicesHub;
