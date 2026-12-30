import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  CircleCheck,
  Clock3,
  Copy,
  Download,
  Eye,
  FileCheck2,
  Home,
  Menu,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import api from "../../services/api";

type TransactionImage = {
  id?: string;
  url?: string;
  is_primary?: boolean;
};

type TransactionProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: TransactionImage[];
};

type TransactionEscrow = {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string | null;
};

type TransactionUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty | null;
  escrow?: TransactionEscrow | null;
  user?: TransactionUser | null;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  avatar?: string | null;
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
};

type TimelineItem = {
  title: string;
  description: string;
  time: string;
  completed: boolean;
};

function StatusBadge({
  children,
  variant = "blue",
}: {
  children: ReactNode;
  variant?: "blue" | "gold" | "green";
}) {
  const styles = {
    blue: "bg-blue-50 text-[#00366c] border-blue-100",
    gold: "bg-amber-50 text-amber-800 border-amber-100",
    green: "bg-emerald-50 text-emerald-700 border-emerald-100",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

function VerificationRow({
  icon,
  title,
  description,
  tone = "blue",
}: {
  icon: ReactNode;
  title: string;
  description: string;
  tone?: "blue" | "gold";
}) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          tone === "gold"
            ? "bg-amber-100 text-amber-700"
            : "bg-blue-100 text-[#00366c]"
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <CircleCheck className="h-4 w-4 text-emerald-600" />
        </div>

        <p className="mt-1 text-sm leading-6 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  copyable = false,
  onCopy,
}: {
  label: string;
  value: string;
  copyable?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-white/65">{label}</span>

      <div className="flex min-w-0 items-center gap-2 text-right">
        <span className="truncate text-sm font-semibold text-white">
          {value}
        </span>

        {copyable && (
          <button
            type="button"
            onClick={onCopy}
            className="rounded-md p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label={`Copy ${label}`}
          >
            <Copy className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatAmount(
  amount?: string | number,
  currency = "NGN",
) {
  if (amount === undefined || amount === null || amount === "") {
    return "Not available";
  }

  const numericAmount = Number(amount);

  if (Number.isNaN(numericAmount)) {
    return `${amount} ${currency}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${numericAmount.toLocaleString()} ${currency}`;
  }
}

function formatStatus(status?: string) {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getInitials(profile?: UserProfile | null) {
  const first = profile?.first_name?.trim()?.[0] ?? "";
  const last = profile?.last_name?.trim()?.[0] ?? "";

  const initials = `${first}${last}`.toUpperCase();

  if (initials) {
    return initials;
  }

  return "U";
}

function getUserDisplayName(
  user?: TransactionUser | null,
  profile?: UserProfile | null,
) {
  const firstName =
    user?.first_name || profile?.first_name || "";
  const lastName =
    user?.last_name || profile?.last_name || "";

  const fullName = `${firstName} ${lastName}`.trim();

  return fullName || user?.email || profile?.email || "User";
}

export default function AutomatedVendorSettlement() {
  const { id } = useParams<{ id: string }>();

  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [receiptDownloaded, setReceiptDownloaded] = useState(false);
  const [shared, setShared] = useState(false);
  const [proofViewed, setProofViewed] = useState(false);

  const [transaction, setTransaction] =
    useState<Transaction | null>(null);
  const [profile, setProfile] =
    useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      if (!id) {
        setError("Transaction ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [transactionResult, profileResult] =
          await Promise.all([
            api<Transaction | ApiResponse<Transaction>>(
              `/transaction/${encodeURIComponent(id)}`,
            ),
            api<UserProfile | ApiResponse<UserProfile>>(
              "/user/fetch-user",
            ),
          ]);

        if (!mounted) {
          return;
        }

        const transactionData =
          transactionResult &&
          typeof transactionResult === "object" &&
          "data" in transactionResult
            ? transactionResult.data
            : transactionResult;

        const profileData =
          profileResult &&
          typeof profileResult === "object" &&
          "data" in profileResult
            ? profileResult.data
            : profileResult;

        setTransaction(
          transactionData as Transaction,
        );

        setProfile(profileData as UserProfile);
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load settlement details.";

        setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      mounted = false;
    };
  }, [id]);

  const status = transaction?.status ?? "";
  const statusLabel = formatStatus(status);
  const isFinalized = [
    "completed",
    "complete",
    "released",
    "finalized",
    "success",
    "successful",
    "paid",
  ].includes(status.toLowerCase());

  const amount = formatAmount(
    transaction?.amount,
    transaction?.currency || "NGN",
  );

  const transactionReference =
    transaction?.reference ||
    transaction?.id ||
    id ||
    "Not available";

  const accountName = getUserDisplayName(
    transaction?.user,
    profile,
  );

  const propertyTitle =
    transaction?.property?.property_title ||
    "Property transaction";

  const propertyLocation = [
    transaction?.property?.city,
    transaction?.property?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const timeline = useMemo<TimelineItem[]>(() => {
    const createdTime = formatDateTime(
      transaction?.created_at,
    );

    const updatedTime = formatDateTime(
      transaction?.updated_at,
    );

    const releasedTime = formatDateTime(
      transaction?.escrow?.released_at,
    );

    const hasRelease =
      Boolean(transaction?.escrow?.released_at) ||
      ["released", "completed", "complete", "finalized"].includes(
        status.toLowerCase(),
      );

    const hasTransaction =
      Boolean(transaction?.created_at) ||
      Boolean(transaction?.id);

    return [
      {
        title: hasRelease
          ? "Funds Released"
          : "Settlement Status",
        description: hasRelease
          ? "Escrow release information was returned by the transaction service."
          : `Current transaction status: ${statusLabel}.`,
        time: hasRelease
          ? releasedTime
          : updatedTime,
        completed: hasRelease,
      },
      {
        title: "Transaction Updated",
        description:
          "The latest transaction status and settlement information were retrieved from DomyHeritage.",
        time: updatedTime,
        completed: Boolean(transaction?.updated_at),
      },
      {
        title: "Transaction Created",
        description: `Transaction ${transactionReference} was created for ${propertyTitle}.`,
        time: createdTime,
        completed: hasTransaction,
      },
    ];
  }, [
    propertyTitle,
    status,
    statusLabel,
    transaction?.created_at,
    transaction?.escrow?.released_at,
    transaction?.id,
    transaction?.updated_at,
    transactionReference,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        transactionReference,
      );

      setCopied(true);

      window.setTimeout(
        () => setCopied(false),
        1800,
      );
    } catch {
      setCopied(true);

      window.setTimeout(
        () => setCopied(false),
        1800,
      );
    }
  };

  const handleDownload = () => {
    const receipt = [
      "DomyHeritage Settlement Receipt",
      "",
      `Status: ${statusLabel}`,
      `Transaction Reference: ${transactionReference}`,
      `Transaction Type: ${formatStatus(transaction?.type)}`,
      `Settlement Amount: ${amount}`,
      `Account: ${accountName}`,
      `Property: ${propertyTitle}`,
      `Location: ${propertyLocation || "Not available"}`,
      `Property ID: ${transaction?.property_id || "Not available"}`,
      `Transaction ID: ${transaction?.id || id || "Not available"}`,
      `Escrow Status: ${formatStatus(transaction?.escrow?.status)}`,
      `Created: ${formatDateTime(transaction?.created_at)}`,
      `Updated: ${formatDateTime(transaction?.updated_at)}`,
      `Released: ${formatDateTime(transaction?.escrow?.released_at)}`,
      "",
      "This receipt was generated from the DomyHeritage transaction record.",
    ].join("\n");

    const blob = new Blob([receipt], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      "domyheritage-settlement-receipt.txt";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);

    setReceiptDownloaded(true);

    window.setTimeout(
      () => setReceiptDownloaded(false),
      2000,
    );
  };

  const handleShare = async () => {
    const shareText = [
      "DomyHeritage settlement",
      `Reference: ${transactionReference}`,
      `Amount: ${amount}`,
      `Status: ${statusLabel}`,
      `Property: ${propertyTitle}`,
    ].join("\n");

    try {
      if (navigator.share) {
        await navigator.share({
          title: "DomyHeritage Settlement",
          text: shareText,
        });

        setShared(true);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(
          shareText,
        );

        setShared(true);
      }

      window.setTimeout(
        () => setShared(false),
        1800,
      );
    } catch {
      // User cancelled the native share dialog.
    }
  };

  const avatarUrl =
    profile?.avatar ||
    undefined;

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-slate-900 md:pb-0">
      {/* Desktop / Mobile Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-[#f7f9fc]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 md:h-[72px] md:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 text-[#00366c] transition hover:bg-slate-200 md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/"
              className="text-xl font-extrabold tracking-tight text-[#00366c] md:text-2xl"
            >
              DomyHeritage
            </Link>

            <nav className="ml-6 hidden items-center gap-6 md:flex">
              <Link
                to="/"
                className="text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
              >
                Home
              </Link>

              <Link
                to="/properties"
                className="text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
              >
                Properties
              </Link>

              <Link
                to="/transactions"
                className="text-sm font-semibold text-[#00366c]"
              >
                Transactions
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <button
              type="button"
              className="hidden rounded-lg p-2 text-slate-500 transition hover:bg-slate-200 hover:text-[#00366c] sm:block"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200 hover:text-[#00366c]"
              aria-label="Notifications"
            >
              <div className="relative">
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#f7f9fc]" />
                <Clock3 className="h-5 w-5" />
              </div>
            </button>

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={accountName}
                className="h-9 w-9 rounded-full object-cover shadow-sm md:h-10 md:w-10"
              />
            ) : (
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0b4d91] text-xs font-bold text-white shadow-sm md:h-10 md:w-10"
                title={accountName}
              >
                {getInitials(profile)}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />

          <aside className="relative h-full w-[290px] bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="text-xl font-extrabold text-[#00366c]"
              >
                DomyHeritage
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="space-y-1">
              {[
                { label: "Home", to: "/", icon: Home },
                {
                  label: "Properties",
                  to: "/properties",
                  icon: Search,
                },
                {
                  label: "Transactions",
                  to: "/transactions",
                  icon: FileCheck2,
                },
                {
                  label: "Wallet",
                  to: "/wallet",
                  icon: Wallet,
                },
                {
                  label: "Profile",
                  to: "/profile",
                  icon: User,
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-[#00366c]"
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-5 py-7 md:px-12 md:py-10">
        {/* Breadcrumb */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
          <Link
            to="/transactions"
            className="transition hover:text-[#00366c]"
          >
            Transactions
          </Link>

          <ChevronRight className="h-4 w-4" />

          <span className="text-slate-900">
            Automated Settlement
          </span>
        </div>

        {loading ? (
          <div className="flex min-h-[520px] items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-[#00366c]" />
              <p className="text-sm font-semibold text-slate-600">
                Loading settlement details...
              </p>
            </div>
          </div>
        ) : error ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
              <X className="h-7 w-7" />
            </div>

            <h1 className="text-xl font-bold text-slate-900">
              Unable to load settlement
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {error}
            </p>

            <Link
              to="/transactions"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Back to Transactions
              <ChevronRight className="h-4 w-4" />
            </Link>
          </section>
        ) : (
          <>
            {/* Confirmation Hero */}
            <section className="mb-10 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700 shadow-sm md:h-20 md:w-20">
                <CheckCircle2 className="h-9 w-9 md:h-11 md:w-11" />
              </div>

              <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                <StatusBadge
                  variant={
                    isFinalized ? "green" : "blue"
                  }
                >
                  <Check className="mr-1.5 h-3.5 w-3.5" />
                  {statusLabel}
                </StatusBadge>

                <StatusBadge variant="gold">
                  {formatStatus(transaction?.type) ||
                    "Transaction"}
                </StatusBadge>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] md:text-4xl">
                Settlement{" "}
                {isFinalized
                  ? "Finalized"
                  : "Details"}
              </h1>

              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-500 md:text-base">
                Transaction{" "}
                <span className="font-semibold text-slate-700">
                  {transactionReference}
                </span>{" "}
                for {propertyTitle}.
                {propertyLocation
                  ? ` ${propertyLocation}.`
                  : ""}
              </p>
            </section>

            {/* Main Bento Layout */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7">
              {/* Left */}
              <div className="space-y-6 lg:col-span-7">
                {/* Verification Engine */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>

                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          Transaction Verification
                        </h2>

                        <p className="text-xs text-slate-500">
                          Transaction and escrow status
                        </p>
                      </div>
                    </div>

                    <StatusBadge variant="blue">
                      {statusLabel}
                    </StatusBadge>
                  </div>

                  <div className="space-y-3">
                    <VerificationRow
                      icon={
                        <Zap className="h-5 w-5" />
                      }
                      title="Transaction Record"
                      description={`Reference ${transactionReference} was retrieved from the authenticated transaction record.`}
                      tone="gold"
                    />

                    <VerificationRow
                      icon={
                        <Sparkles className="h-5 w-5" />
                      }
                      title="Property Information"
                      description={
                        propertyLocation
                          ? `${propertyTitle} is associated with ${propertyLocation}.`
                          : `${propertyTitle} is associated with this transaction.`
                      }
                    />

                    <VerificationRow
                      icon={
                        <FileCheck2 className="h-5 w-5" />
                      }
                      title="Escrow Record"
                      description={
                        transaction?.escrow
                          ?.status
                          ? `Escrow status: ${formatStatus(
                              transaction.escrow.status,
                            )}.`
                          : "No escrow status was returned for this transaction."
                      }
                    />
                  </div>
                </section>

                {/* Proof of Work */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 md:px-6">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Transaction Evidence
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500">
                        Property and escrow information
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setProofViewed(true)
                      }
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[#00366c] transition hover:bg-blue-50"
                    >
                      <Eye className="h-4 w-4" />
                      View Detail
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setProofViewed(true)
                    }
                    className="group relative block h-64 w-full overflow-hidden bg-gradient-to-br from-slate-300 via-slate-100 to-slate-400 text-left md:h-80"
                    aria-label="View transaction detail"
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_30%,rgba(255,255,255,0.9),transparent_20%),linear-gradient(135deg,#cbd5e1,#f8fafc_48%,#94a3b8)]" />

                    <div className="absolute left-[15%] top-[25%] h-28 w-28 rounded-full border-[14px] border-slate-500/70 bg-slate-200/80 shadow-xl md:h-36 md:w-36" />

                    <div className="absolute left-[28%] top-[45%] h-8 w-[45%] rounded-full bg-slate-600 shadow-lg md:h-10" />

                    <div className="absolute right-[16%] top-[24%] h-24 w-16 rounded-lg border-4 border-slate-500 bg-slate-100 shadow-xl md:h-28 md:w-20">
                      <div className="absolute left-2 right-2 top-6 h-1 rounded bg-slate-400" />
                      <div className="absolute left-2 right-4 top-10 h-1 rounded bg-slate-300" />
                    </div>

                    <div className="absolute bottom-5 left-5 rounded-lg border border-white/50 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm">
                      Transaction verified ·{" "}
                      {formatDateTime(
                        transaction?.updated_at,
                      )}
                    </div>

                    <div className="absolute inset-0 flex items-center justify-center bg-[#00366c]/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <span className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-[#00366c] shadow-xl">
                        <Eye className="h-4 w-4" />
                        View Detail
                      </span>
                    </div>
                  </button>
                </section>
              </div>

              {/* Right */}
              <div className="space-y-6 lg:col-span-5">
                {/* Settlement Receipt */}
                <section className="relative overflow-hidden rounded-2xl bg-[#00366c] p-6 text-white shadow-xl md:p-7">
                  <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border-[24px] border-white/5" />

                  <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full border-[20px] border-white/5" />

                  <div className="relative">
                    <div className="mb-7 flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                        <ShieldCheck className="h-5 w-5" />
                      </div>

                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">
                          Settlement Record
                        </p>

                        <p className="text-sm font-bold text-white">
                          {statusLabel}
                        </p>
                      </div>
                    </div>

                    <div className="mb-7">
                      <p className="mb-1 text-sm text-white/65">
                        Settlement Amount
                      </p>

                      <p className="text-4xl font-extrabold tracking-tight md:text-5xl">
                        {amount}
                      </p>
                    </div>

                    <div className="space-y-4 border-t border-white/15 pt-5">
                      <DetailRow
                        label="Account"
                        value={accountName}
                      />

                      <DetailRow
                        label="Property"
                        value={propertyTitle}
                      />

                      <DetailRow
                        label="Transaction Reference"
                        value={
                          copied
                            ? "Copied!"
                            : transactionReference
                        }
                        copyable
                        onCopy={handleCopy}
                      />

                      <DetailRow
                        label="Escrow"
                        value={formatStatus(
                          transaction?.escrow
                            ?.status,
                        )}
                      />
                    </div>

                    <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center gap-2 text-xs text-white/70">
                        <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        Transaction recorded in the DomyHeritage ledger.
                      </div>
                    </div>
                  </div>
                </section>

                {/* Timeline */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                  <div className="mb-6">
                    <p className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
                      Transaction Summary
                    </p>

                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      Settlement Timeline
                    </h2>
                  </div>

                  <div className="relative">
                    <div className="absolute bottom-5 left-[11px] top-5 w-px bg-slate-200" />

                    <div className="space-y-6">
                      {timeline.map((item) => (
                        <div
                          key={item.title}
                          className="relative flex gap-4 pl-1"
                        >
                          <div
                            className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-4 border-white ${
                              item.completed
                                ? "bg-[#00366c]"
                                : "bg-slate-300"
                            }`}
                          >
                            {item.completed && (
                              <Check className="h-3 w-3 text-white" />
                            )}
                          </div>

                          <div className="min-w-0 -translate-y-0.5">
                            <p
                              className={`text-sm font-bold ${
                                item.title ===
                                "Funds Released"
                                  ? "text-[#00366c]"
                                  : "text-slate-800"
                              }`}
                            >
                              {item.title}
                            </p>

                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              {item.description}
                            </p>

                            <p className="mt-1 text-xs font-semibold text-slate-400">
                              {item.time}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Actions */}
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-900/10 transition hover:bg-[#0b4d91] active:scale-[0.99]"
                  >
                    {receiptDownloaded ? (
                      <>
                        <CheckCircle2 className="h-5 w-5" />
                        Receipt Saved
                      </>
                    ) : (
                      <>
                        <Download className="h-5 w-5" />
                        Download Receipt
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="flex min-h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#00366c]"
                    aria-label="Share settlement"
                  >
                    {shared ? (
                      <Check className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Share2 className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Note */}
            <section className="mt-7 flex flex-col gap-4 rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#00366c] shadow-sm">
                  <ShieldCheck className="h-4 w-4" />
                </div>

                <div>
                  <p className="text-sm font-bold text-[#00366c]">
                    Automated settlement protection
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Transaction, property, escrow, and settlement
                    details are retained for audit purposes.
                  </p>
                </div>
              </div>

              <Link
                to="/transactions"
                className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-[#00366c] hover:underline"
              >
                View Transactions
                <ChevronRight className="h-4 w-4" />
              </Link>
            </section>
          </>
        )}
      </main>

      {/* Transaction Detail Modal */}
      {proofViewed && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Transaction Detail
                </h2>

                <p className="text-xs text-slate-500">
                  {transactionReference}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setProofViewed(false)
                }
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close transaction detail"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative h-72 bg-gradient-to-br from-slate-300 via-slate-100 to-slate-400 md:h-[430px]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_30%,rgba(255,255,255,0.9),transparent_20%),linear-gradient(135deg,#cbd5e1,#f8fafc_48%,#94a3b8)]" />

              <div className="absolute left-[18%] top-[25%] h-28 w-28 rounded-full border-[14px] border-slate-500/70 bg-slate-200/80 shadow-xl md:h-40 md:w-40" />

              <div className="absolute left-[30%] top-[46%] h-9 w-[43%] rounded-full bg-slate-600 shadow-lg md:h-12" />

              <div className="absolute right-[18%] top-[24%] h-28 w-20 rounded-lg border-4 border-slate-500 bg-slate-100 shadow-xl">
                <div className="absolute left-2 right-2 top-7 h-1 rounded bg-slate-400" />
                <div className="absolute left-2 right-4 top-12 h-1 rounded bg-slate-300" />
              </div>

              <div className="absolute bottom-5 left-5 rounded-lg bg-slate-950/70 px-4 py-3 text-xs font-semibold text-white backdrop-blur-sm">
                Transaction: {statusLabel}
              </div>
            </div>

            <div className="grid gap-3 border-t border-slate-200 px-5 py-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-400">
                  Property
                </p>

                <p className="mt-1 text-sm font-bold text-slate-900">
                  {propertyTitle}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {propertyLocation ||
                    "Location not available"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-400">
                  Escrow
                </p>

                <p className="mt-1 text-sm font-bold text-slate-900">
                  {formatStatus(
                    transaction?.escrow?.status,
                  )}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Released:{" "}
                  {formatDateTime(
                    transaction?.escrow
                      ?.released_at,
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CircleCheck className="h-4 w-4" />
                Transaction record retrieved successfully
              </div>

              <button
                type="button"
                onClick={() =>
                  setProofViewed(false)
                }
                className="rounded-lg bg-[#00366c] px-4 py-2 text-sm font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Small screen accessibility helper */}
      <div className="sr-only">
        <span>
          Automated settlement for transaction{" "}
          {transactionReference}.
        </span>
      </div>
    </div>
  );
}
