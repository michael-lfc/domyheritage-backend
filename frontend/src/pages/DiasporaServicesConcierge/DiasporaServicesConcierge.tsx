import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  FileText,
  Home,
  Landmark,
  Menu,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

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
  phone?: string;
  nationality?: string;
  country?: string;
};

type WalletData = {
  id: string;
  user_id: string;
  balance: string;
  currency: string;
  is_active: boolean;
  created_at: string;
};

type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title: string;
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
  availability_status?: string;
  is_verified?: boolean;
  images?: PropertyImage[];
  created_at?: string;
};

type Transaction = {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  type: string;
  property_id?: string;
  created_at: string;
  updated_at?: string;
  property?: {
    id: string;
    property_title: string;
    city?: string;
    state?: string;
    price?: string;
    images?: PropertyImage[];
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at?: string;
    released_at?: string | null;
  };
};

type Document = {
  id: string;
  user_id: string;
  property_id?: string;
  document_name: string;
  document_type: string;
  document_url: string;
  qr_code?: string;
  is_verified: boolean;
  created_at: string;
  property?: {
    id: string;
    property_title: string;
    city?: string;
    state?: string;
  };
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

type ToastType = "success" | "error" | "info";

type Toast = {
  message: string;
  type: ToastType;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data: T;
  message?: string;
};

const formatMoney = (amount: string | number | undefined, currency = "NGN") => {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericAmount);
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getImageUrl = (images?: PropertyImage[]) => {
  if (!images?.length) return "";

  const primary = images.find((image) => image.is_primary);
  return primary?.url || primary?.image_url || images[0]?.url || images[0]?.image_url || "";
};

const getStatusLabel = (status?: string) => {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getInitials = (firstName?: string, lastName?: string) => {
  const first = firstName?.charAt(0) || "";
  const last = lastName?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "U";
};

const unwrapProperties = (response: unknown): Property[] => {
  const envelope = response as ApiEnvelope<unknown>;
  let data: any = envelope?.data;

  if (data?.success !== undefined && data?.data !== undefined) {
    data = data.data;
  }

  if (data?.data !== undefined) {
    data = data.data;
  }

  if (Array.isArray(data)) {
    return data as Property[];
  }

  return [];
};

const unwrapDocuments = (response: unknown): Document[] => {
  const envelope = response as ApiEnvelope<unknown>;
  const data: any = envelope?.data;

  if (Array.isArray(data)) {
    return data as Document[];
  }

  if (Array.isArray(data?.data)) {
    return data.data as Document[];
  }

  return [];
};

const unwrapTransactions = (response: unknown): Transaction[] => {
  const data: any = (response as { data?: unknown })?.data;

  if (Array.isArray(data)) {
    return data as Transaction[];
  }

  if (Array.isArray(data?.data)) {
    return data.data as Transaction[];
  }

  return [];
};

const unwrapSupportTickets = (response: unknown): SupportTicket[] => {
  const data: any = (response as { data?: unknown })?.data;

  if (Array.isArray(data)) {
    return data as SupportTicket[];
  }

  if (Array.isArray(data?.data)) {
    return data.data as SupportTicket[];
  }

  return [];
};

function ServiceCard({
  icon,
  title,
  description,
  href,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00366c]/8 text-[#00366c]">
        {icon}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
        </div>

        <ArrowRight className="h-5 w-5 shrink-0 text-[#00366c]" />
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-[24px] border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      to={href || "#"}
      className="block rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      {content}
    </Link>
  );
}

export default function DiasporaServicesConcierge() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentPropertyId, setPaymentPropertyId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentType, setPaymentType] = useState("property_purchase");

  const showNotice = useCallback((message: string, type: ToastType = "info") => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 3500);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  const loadPageData = useCallback(async () => {
    setLoading(true);

    const results = await Promise.allSettled([
      api("/user/fetch-user"),
      api("/user/my-wallet"),
      api("/user/my-properties"),
      api("/transaction/my-history?page=1&limit=10&order=desc"),
      api("/document-vault/my-documents"),
      api("/support/my-support?page=1&limit=10&order=desc"),
    ]);

    const [profileResult, walletResult, propertiesResult, transactionsResult, documentsResult, supportResult] =
      results;

    if (profileResult.status === "fulfilled") {
      const response = profileResult.value as ApiEnvelope<UserProfile>;
      setProfile(response.data);
    }

    if (walletResult.status === "fulfilled") {
      const response = walletResult.value as ApiEnvelope<WalletData>;
      setWallet(response.data);
    }

    if (propertiesResult.status === "fulfilled") {
      setProperties(unwrapProperties(propertiesResult.value));
    }

    if (transactionsResult.status === "fulfilled") {
      setTransactions(unwrapTransactions(transactionsResult.value));
    }

    if (documentsResult.status === "fulfilled") {
      setDocuments(unwrapDocuments(documentsResult.value));
    }

    if (supportResult.status === "fulfilled") {
      setSupportTickets(unwrapSupportTickets(supportResult.value));
    }

    const failed = results.filter((result) => result.status === "rejected");

    if (failed.length === results.length) {
      showNotice("Unable to load your concierge information.", "error");
    }

    setLoading(false);
  }, [showNotice]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const activeCases = useMemo(
    () => supportTickets.filter((ticket) => ticket.status !== "resolved" && ticket.status !== "closed"),
    [supportTickets],
  );

  const latestProperty = properties[0];
  const latestDocument = documents[0];

  const fullName = profile
    ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
    : "Diaspora Member";

  const avatar = profile?.avatar || "";

  const handleOpenTransaction = async (transaction: Transaction) => {
    setActionLoading(true);

    try {
      const response = (await api(`/transaction/${transaction.id}`)) as Transaction;
      setSelectedTransaction(response);
    } catch {
      setSelectedTransaction(transaction);
      showNotice("Showing the transaction information already available.", "info");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenProperty = async (property: Property) => {
    setActionLoading(true);

    try {
      const response = (await api(`/property/${property.id}`)) as ApiEnvelope<Property>;
      setSelectedProperty(response.data);
    } catch {
      setSelectedProperty(property);
      showNotice("Showing the property information already available.", "info");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDocument = async (document: Document) => {
    setActionLoading(true);

    try {
      const response = (await api(`/document-vault/${document.id}`)) as ApiEnvelope<Document>;
      setSelectedDocument(response.data);
    } catch {
      setSelectedDocument(document);
      showNotice("Showing the document information already available.", "info");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    if (!window.confirm("Delete this document from your document vault?")) {
      return;
    }

    setActionLoading(true);

    try {
      await api(`/document-vault/${documentId}`, {
        method: "DELETE",
      });

      setDocuments((current) => current.filter((document) => document.id !== documentId));
      setSelectedDocument(null);
      showNotice("Document deleted successfully.", "success");
    } catch {
      showNotice("Unable to delete the document.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateSupportTicket = async () => {
    if (!requestTitle.trim() || !requestDescription.trim()) {
      showNotice("Please enter a request title and description.", "error");
      return;
    }

    setActionLoading(true);

    try {
      const response = (await api("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email: profile?.email || "",
          issue_title: requestTitle.trim(),
          issue_description: requestDescription.trim(),
        }),
      })) as {
        message?: string;
        ticket?: SupportTicket;
      };

      if (response.ticket) {
        setSupportTickets((current) => [response.ticket as SupportTicket, ...current]);
      }

      setRequestTitle("");
      setRequestDescription("");
      setRequestModalOpen(false);
      showNotice(response.message || "Support ticket created successfully.", "success");
    } catch {
      showNotice("Unable to create your concierge request.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLegalRequest = () => {
    setRequestTitle("Legal concierge assistance");
    setRequestDescription(
      "I would like assistance with a property-related legal process. Please contact me with the next steps.",
    );
    setRequestModalOpen(true);
  };

  const handleProjectMonitoring = () => {
    if (latestProperty) {
      void handleOpenProperty(latestProperty);
      return;
    }

    setRequestTitle("Project monitoring request");
    setRequestDescription(
      "I would like an update on the monitoring and current status of my property project.",
    );
    setRequestModalOpen(true);
  };

  const handlePaymentInitialization = async () => {
    const amount = Number(paymentAmount);

    if (!paymentPropertyId) {
      showNotice("Select a property for the payment.", "error");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice("Enter a valid payment amount.", "error");
      return;
    }

    setActionLoading(true);

    try {
      const response = (await api("/payment/initialize-payment", {
        method: "POST",
        body: JSON.stringify({
          amount,
          type: paymentType,
          property_id: paymentPropertyId,
          currency: "NGN",
          callback_url: `${window.location.origin}/payment/callback`,
        }),
      })) as {
        message?: string;
        authorization_url?: string;
        access_code?: string;
        reference?: string;
      };

      if (response.authorization_url) {
        window.location.href = response.authorization_url;
        return;
      }

      showNotice(response.message || "Payment initialized successfully.", "success");
      setPaymentModalOpen(false);
    } catch {
      showNotice("Unable to initialize the payment.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSearch = () => {
    const query = window.prompt("What would you like help with?");

    if (!query?.trim()) {
      return;
    }

    setRequestTitle(`Concierge search: ${query.trim()}`);
    setRequestDescription(
      `I need assistance with: ${query.trim()}`,
    );
    setRequestModalOpen(true);
  };

  const handleMessageConsultant = () => {
    setRequestTitle("Consultant assistance");
    setRequestDescription(
      "I would like to speak with my dedicated DomyHeritage consultant about my property and investment needs.",
    );
    setRequestModalOpen(true);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3" onClick={closeMobileMenu}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <Home className="h-5 w-5" />
            </div>

            <div className="hidden sm:block">
              <p className="text-sm font-extrabold tracking-tight text-[#00366c]">DomyHeritage</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Diaspora Concierge
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            <Link className="text-sm font-semibold text-slate-600 hover:text-[#00366c]" to="/">
              Home
            </Link>
            <Link
              className="text-sm font-semibold text-slate-600 hover:text-[#00366c]"
              to="/explore-properties"
            >
              Properties
            </Link>
            <Link
              className="text-sm font-semibold text-slate-600 hover:text-[#00366c]"
              to="/investment"
            >
              Investment
            </Link>
            <Link
              className="text-sm font-semibold text-[#00366c]"
              to="/diaspora-services"
            >
              Concierge
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSearch}
              aria-label="Search"
              className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 md:flex"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeCases.length) {
                  setRequestModalOpen(true);
                  setRequestTitle(activeCases[0].issue_title);
                  setRequestDescription(activeCases[0].issue_description);
                } else {
                  showNotice("No new concierge messages.", "info");
                }
              }}
              aria-label="Messages"
              className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 md:flex"
            >
              <MessageCircle className="h-5 w-5" />
            </button>

            <Link
              to="/profile"
              className="hidden h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#00366c]/10 text-sm font-bold text-[#00366c] md:flex"
              aria-label="Profile"
            >
              {avatar ? (
                <img src={avatar} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                getInitials(profile?.first_name, profile?.last_name)
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="mx-auto flex max-w-[1280px] flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  handleSearch();
                }}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Search className="h-4 w-4" />
                Search
              </button>

              <Link
                to="/"
                onClick={closeMobileMenu}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Home
              </Link>

              <Link
                to="/explore-properties"
                onClick={closeMobileMenu}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Properties
              </Link>

              <Link
                to="/investment"
                onClick={closeMobileMenu}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Investment
              </Link>

              <Link
                to="/wallet"
                onClick={closeMobileMenu}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Wallet
              </Link>

              <Link
                to="/profile"
                onClick={closeMobileMenu}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-12">
        <section className="relative overflow-hidden rounded-[32px] bg-[#00366c] px-6 py-10 text-white shadow-xl sm:px-10 lg:px-12 lg:py-14">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-32 right-1/3 h-72 w-72 rounded-full bg-[#D4A017]/10 blur-3xl" />

          <div className="relative max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white/85">
              <ShieldCheck className="h-4 w-4" />
              Your dedicated diaspora concierge
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Welcome back, {profile?.first_name || "Member"}.
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
              Manage your Nigerian property, documents, payments, investments and support
              requests from one secure place.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-[#00366c] shadow-sm transition hover:bg-slate-50"
              >
                New Request
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const element = document.getElementById("case-history");
                  element?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
              >
                Case History
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Wallet</p>
              <Wallet className="h-5 w-5 text-[#00366c]" />
            </div>
            <p className="mt-3 text-xl font-extrabold text-slate-900">
              {loading
                ? "Loading..."
                : formatMoney(wallet?.balance, wallet?.currency || "NGN")}
            </p>
            <Link
              to="/wallet"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]"
            >
              Open wallet
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Properties
              </p>
              <Home className="h-5 w-5 text-[#00366c]" />
            </div>
            <p className="mt-3 text-xl font-extrabold text-slate-900">
              {loading ? "Loading..." : properties.length}
            </p>
            <Link
              to="/explore-properties"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]"
            >
              Explore properties
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Documents
              </p>
              <FileCheck2 className="h-5 w-5 text-[#00366c]" />
            </div>
            <p className="mt-3 text-xl font-extrabold text-slate-900">
              {loading ? "Loading..." : documents.length}
            </p>
            <Link
              to="/shared-documents"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]"
            >
              View documents
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Active Cases
              </p>
              <MessageCircle className="h-5 w-5 text-[#00366c]" />
            </div>
            <p className="mt-3 text-xl font-extrabold text-slate-900">
              {loading ? "Loading..." : activeCases.length}
            </p>
            <button
              type="button"
              onClick={() => {
                document.getElementById("case-history")?.scrollIntoView({
                  behavior: "smooth",
                });
              }}
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]"
            >
              View cases
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
              Concierge services
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Everything handled for you
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <ServiceCard
              icon={<Landmark className="h-6 w-6" />}
              title="Mortgage Assistance"
              description="Get support with your property financing and diaspora home-buying journey."
              href="/diaspora-services"
              onClick={() => {
                setRequestTitle("Mortgage assistance");
                setRequestDescription(
                  "I would like assistance with mortgage and property financing options for my diaspora property journey.",
                );
                setRequestModalOpen(true);
              }}
            />

            <ServiceCard
              icon={<Home className="h-6 w-6" />}
              title="Property & Asset Management"
              description={
                latestProperty
                  ? `${latestProperty.property_title} and your other managed properties.`
                  : "Review and manage your Nigerian property portfolio."
              }
              onClick={() => {
                if (latestProperty) {
                  void handleOpenProperty(latestProperty);
                } else {
                  showNotice("No properties are currently associated with your account.", "info");
                }
              }}
            />

            <ServiceCard
              icon={<FileText className="h-6 w-6" />}
              title="Secure Document Handling"
              description={
                latestDocument
                  ? `${documents.length} document${documents.length === 1 ? "" : "s"} available in your vault.`
                  : "Securely access your property and verification documents."
              }
              href="/shared-documents"
              onClick={() => {
                if (latestDocument) {
                  void handleOpenDocument(latestDocument);
                } else {
                  showNotice("No documents are currently available in your vault.", "info");
                }
              }}
            />

            <ServiceCard
              icon={<Wallet className="h-6 w-6" />}
              title="Protected Payments"
              description="Initialize secure property payments through the protected Paystack payment flow."
              onClick={() => setPaymentModalOpen(true)}
            />
          </div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Legal concierge
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                  Navigate your property process with confidence
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
                  Create a dedicated support case whenever you need help with a property-related
                  legal process.
                </p>
              </div>

              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00366c]/8 text-[#00366c] sm:flex">
                <ShieldCheck className="h-6 w-6" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLegalRequest}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#0b4d91]"
            >
              Start Legal Process
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
              Project monitoring
            </p>

            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
              Stay close to your property
            </h2>

            {latestProperty ? (
              <>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Latest property:{" "}
                  <span className="font-bold text-slate-700">
                    {latestProperty.property_title}
                  </span>
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {latestProperty.city || "Nigeria"}
                  {latestProperty.state ? `, ${latestProperty.state}` : ""}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                No managed property is currently available.
              </p>
            )}

            <button
              type="button"
              onClick={handleProjectMonitoring}
              className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-[#00366c]"
            >
              View Latest Updates
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[28px] bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00366c]/8 text-[#00366c]">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-slate-400">
                  Remittance & Payments
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {wallet ? formatMoney(wallet.balance, wallet.currency) : "Loading..."}
                </h2>
              </div>
            </div>

            <p className="mt-5 text-sm leading-6 text-slate-500">
              Your current digital wallet balance is available for secure property-related
              transactions.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-extrabold text-white"
              >
                <Send className="h-4 w-4" />
                Send Payment
              </button>

              <Link
                to="/wallet"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700"
              >
                Open Wallet
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-[28px] bg-[#00366c] p-6 text-white shadow-sm sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                <MessageCircle className="h-5 w-5" />
              </div>

              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-200">
                  Dedicated Consultant
                </p>
                <h2 className="text-xl font-extrabold">
                  {fullName}
                </h2>
              </div>
            </div>

            <p className="mt-5 text-sm leading-6 text-blue-100">
              Your concierge support team is available to help coordinate your property journey.
            </p>

            <button
              type="button"
              onClick={handleMessageConsultant}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#00366c]"
            >
              <MessageCircle className="h-4 w-4" />
              Message Consultant
            </button>
          </div>
        </section>

        <section id="case-history" className="mt-10">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                Case history
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                Recent activity
              </h2>
            </div>

            <Link
              to="/transactions"
              className="hidden items-center gap-1 text-sm font-bold text-[#00366c] sm:flex"
            >
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
            {transactions.length === 0 ? (
              <div className="p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-500">
                  No transactions found.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {transactions.slice(0, 5).map((transaction) => (
                  <button
                    key={transaction.id}
                    type="button"
                    onClick={() => void handleOpenTransaction(transaction)}
                    className="flex w-full items-center gap-4 p-5 text-left transition hover:bg-slate-50 sm:p-6"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#00366c]/8 text-[#00366c]">
                      <Landmark className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {transaction.property?.property_title ||
                          getStatusLabel(transaction.type)}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        {transaction.reference} · {formatDate(transaction.created_at)}
                      </p>
                    </div>

                    <div className="hidden text-right sm:block">
                      <p className="text-sm font-extrabold text-slate-900">
                        {formatMoney(transaction.amount, transaction.currency)}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-400">
                        {getStatusLabel(transaction.status)}
                      </p>
                    </div>

                    <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Document vault
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                  Your secure documents
                </h2>
              </div>

              <FileCheck2 className="h-6 w-6 text-[#00366c]" />
            </div>

            <div className="mt-5 space-y-3">
              {documents.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  No documents found.
                </p>
              ) : (
                documents.slice(0, 3).map((document) => (
                  <div
                    key={document.id}
                    className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#00366c]">
                      <FileText className="h-5 w-5" />
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleOpenDocument(document)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-bold text-slate-800">
                        {document.document_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {document.is_verified ? "Verified" : "Pending verification"}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteDocument(document.id)}
                      className="text-xs font-bold text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Support cases
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                  Concierge requests
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="rounded-xl bg-[#00366c] px-3 py-2 text-xs font-extrabold text-white"
              >
                New
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {supportTickets.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  No support cases found.
                </p>
              ) : (
                supportTickets.slice(0, 3).map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => {
                      setRequestTitle(ticket.issue_title);
                      setRequestDescription(ticket.issue_description);
                      setRequestModalOpen(true);
                    }}
                    className="w-full rounded-2xl bg-slate-50 p-4 text-left transition hover:bg-slate-100"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {ticket.issue_title}
                      </p>

                      <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase text-[#00366c]">
                        {getStatusLabel(ticket.status)}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
                      {ticket.issue_description}
                    </p>

                    <p className="mt-2 text-[11px] font-semibold text-slate-400">
                      {formatDate(ticket.created_at)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <Link
            to="/"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-slate-500"
          >
            <Home className="h-5 w-5" />
            Home
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-slate-500"
          >
            <Search className="h-5 w-5" />
            Search
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-slate-500"
          >
            <Landmark className="h-5 w-5" />
            Invest
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-slate-500"
          >
            <Wallet className="h-5 w-5" />
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-slate-500"
          >
            {avatar ? (
              <img
                src={avatar}
                alt={fullName}
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00366c]/10 text-[8px] text-[#00366c]">
                {getInitials(profile?.first_name, profile?.last_name)}
              </div>
            )}
            Profile
          </Link>
        </div>
      </nav>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:bottom-6">
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                toast.type === "success"
                  ? "bg-emerald-50 text-emerald-600"
                  : toast.type === "error"
                    ? "bg-red-50 text-red-600"
                    : "bg-blue-50 text-[#00366c]"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : toast.type === "error" ? (
                <X className="h-4 w-4" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
            </div>

            <p className="flex-1 text-sm font-semibold leading-6 text-slate-700">
              {toast.message}
            </p>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {requestModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Concierge
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  Create a request
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="request-title"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Request title
                </label>
                <input
                  id="request-title"
                  value={requestTitle}
                  onChange={(event) => setRequestTitle(event.target.value)}
                  placeholder="What do you need help with?"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="request-description"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="request-description"
                  value={requestDescription}
                  onChange={(event) => setRequestDescription(event.target.value)}
                  placeholder="Describe what you need assistance with..."
                  rows={6}
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void handleCreateSupportTicket()}
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {actionLoading ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {paymentModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Protected payment
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  Initialize payment
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="payment-property"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Property
                </label>

                <select
                  id="payment-property"
                  value={paymentPropertyId}
                  onChange={(event) => setPaymentPropertyId(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option value="">Select a property</option>
                  {properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.property_title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="payment-type"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Payment type
                </label>

                <select
                  id="payment-type"
                  value={paymentType}
                  onChange={(event) => setPaymentType(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option value="property_purchase">Property purchase</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="payment-amount"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Amount (NGN)
                </label>

                <input
                  id="payment-amount"
                  type="number"
                  min="1"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-blue-50 p-4 text-xs leading-5 text-[#00366c]">
              You will be redirected to the secure Paystack checkout after the payment is
              initialized.
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void handlePaymentInitialization()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {actionLoading ? "Initializing..." : "Continue to Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Transaction
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  Transaction details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTransaction(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Reference</p>
                <p className="mt-1 break-all text-sm font-extrabold text-slate-900">
                  {selectedTransaction.reference}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-400">Amount</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {formatMoney(selectedTransaction.amount, selectedTransaction.currency)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-400">Status</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {getStatusLabel(selectedTransaction.status)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Property</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {selectedTransaction.property?.property_title || "Property transaction"}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Date</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {formatDate(selectedTransaction.created_at)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedProperty && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Property
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  Property details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProperty(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {getImageUrl(selectedProperty.images) && (
              <img
                src={getImageUrl(selectedProperty.images)}
                alt={selectedProperty.property_title}
                className="mt-6 h-48 w-full rounded-2xl object-cover"
              />
            )}

            <div className="mt-6">
              <h3 className="text-xl font-extrabold text-slate-900">
                {selectedProperty.property_title}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {[selectedProperty.city, selectedProperty.state, selectedProperty.country]
                  .filter(Boolean)
                  .join(", ") || "Nigeria"}
              </p>

              {selectedProperty.property_description && (
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {selectedProperty.property_description}
                </p>
              )}

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Price</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {formatMoney(selectedProperty.price, selectedProperty.currency || "NGN")}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Bedrooms</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {selectedProperty.bedrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Bathrooms</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {selectedProperty.bathrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Status</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {getStatusLabel(selectedProperty.availability_status)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedDocument && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#00366c]">
                  Document vault
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  Document details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDocument(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Document</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {selectedDocument.document_name}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Type</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {getStatusLabel(selectedDocument.document_type)}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-400">Verification</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">
                  {selectedDocument.is_verified ? "Verified" : "Pending verification"}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={selectedDocument.document_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-extrabold text-white"
                >
                  <FileText className="h-4 w-4" />
                  Open Document
                </a>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => void handleDeleteDocument(selectedDocument.id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-extrabold text-red-600 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {actionLoading && (
        <div className="pointer-events-none fixed right-4 top-20 z-[80]">
          <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-lg">
            Preparing for DomyHeritage
          </div>
        </div>
      )}
    </div>
  );
}
