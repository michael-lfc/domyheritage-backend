import { useEffect, useMemo, useState } from "react";
import {
  AccountBalanceWallet,
  Analytics,
  ArrowBack,
  CheckCircle,
  ContentCopy,
  Home,
  Menu,
  OpenInNew,
  Person,
  Payments,
  Search,
  Token,
  VerifiedUser,
  Close,
  ErrorOutlined,
  HourglassEmpty,
  Gavel,
  Replay,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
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
  id: string;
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

type TransactionHistoryResponse = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type Event = {
  id: string;
  type: string;
  title: string;
  time: string;
  hash: string;
  transaction: Transaction;
  icon: typeof Token;
  iconClass: string;
};

function formatEventType(type?: string, status?: string) {
  const value = type || status || "Transaction";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatRelativeTime(date?: string) {
  if (!date) return "Recently";

  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) return "Recently";

  const difference = Math.max(0, Date.now() - timestamp);
  const seconds = Math.floor(difference / 1000);

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 30) {
    return `${days}d ago`;
  }

  return new Date(date).toLocaleDateString();
}

function formatAmount(
  amount?: string | number,
  currency?: string,
) {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

  const numericAmount = Number(amount);

  if (Number.isNaN(numericAmount)) {
    return `${amount}${currency ? ` ${currency}` : ""}`;
  }

  return `${numericAmount.toLocaleString()}${currency ? ` ${currency}` : ""}`;
}


function getEventIcon(transaction: Transaction) {
  const type = `${transaction.type || ""} ${transaction.status || ""}`.toLowerCase();

  if (type.includes("escrow")) {
    return {
      icon: VerifiedUser,
      iconClass: "bg-blue-100 text-blue-700",
    };
  }

  if (
    type.includes("refund") ||
    type.includes("failed")
  ) {
    return {
      icon: Replay,
      iconClass: "bg-red-100 text-red-700",
    };
  }

  if (
    type.includes("disput") ||
    type.includes("review")
  ) {
    return {
      icon: Gavel,
      iconClass: "bg-purple-100 text-purple-700",
    };
  }

  if (
    type.includes("pending") ||
    type.includes("escrow")
  ) {
    return {
      icon: HourglassEmpty,
      iconClass: "bg-amber-100 text-amber-700",
    };
  }

  if (
    type.includes("property") ||
    type.includes("purchase") ||
    type.includes("investment")
  ) {
    return {
      icon: Token,
      iconClass: "bg-amber-100 text-amber-700",
    };
  }

  return {
    icon: Payments,
    iconClass: "bg-slate-200 text-slate-700",
  };
}

function transactionToEvent(transaction: Transaction): Event {
  const eventIcon = getEventIcon(transaction);

  return {
    id: transaction.id,
    type: formatEventType(
      transaction.type,
      transaction.status,
    ),
    title:
      transaction.property?.property_title ||
      transaction.reference ||
      "Transaction",
    time: formatRelativeTime(transaction.created_at),
    hash:
      transaction.reference ||
      transaction.id,
    transaction,
    icon: eventIcon.icon,
    iconClass: eventIcon.iconClass,
  };
}

function getStatusLabel(status?: string) {
  return formatEventType(status);
}

function getStatusClasses(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "completed":
      return "bg-green-100 text-green-800";

    case "failed":
      return "bg-red-100 text-red-800";

    case "disputed":
      return "bg-purple-100 text-purple-800";

    case "refunded":
      return "bg-slate-200 text-slate-800";

    case "pending":
      return "bg-amber-100 text-amber-800";

    case "in_escrow":
      return "bg-blue-100 text-blue-800";

    default:
      return "bg-slate-100 text-slate-700";
  }
}

function ExplorerEventCard({
  event,
  active,
  onSelect,
}: {
  event: Event;
  active: boolean;
  onSelect: () => void;
}) {
  const Icon = event.icon;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={[
        "group w-full rounded-xl border p-4 text-left transition-all",
        active
          ? "border-primary/30 bg-white shadow-md"
          : "border-outline-variant/70 bg-white/85 hover:bg-surface-container-highest hover:shadow-sm",
      ].join(" ")}
    >
      <div className="flex items-start gap-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${event.iconClass}`}
        >
          <Icon fontSize="small" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-start justify-between gap-3">
            <span className="text-sm font-semibold text-on-surface">
              {event.type}
            </span>

            <span className="shrink-0 text-[11px] font-medium text-on-surface-variant">
              {event.time}
            </span>
          </div>

          <p className="truncate text-sm text-on-surface-variant">
            {event.title}
          </p>

          <div className="mt-2 truncate font-mono text-[10px] text-outline">
            {event.hash}
          </div>
        </div>
      </div>
    </button>
  );
}

function DetailRow({
  label,
  value,
  copyable = false,
}: {
  label: string;
  value: string;
  copyable?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-[96px_minmax(0,1fr)] md:items-start">
      <div className="text-xs font-semibold text-on-surface-variant">
        {label}
      </div>

      <div className="flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1 break-all rounded-lg bg-surface-container-low p-2 font-mono text-xs text-on-surface">
          {value}
        </div>

        {copyable && (
          <button
            type="button"
            onClick={copy}
            title={copied ? "Copied" : "Copy"}
            className="mt-1 shrink-0 rounded-lg p-2 text-outline transition-colors hover:bg-surface-container-high hover:text-primary"
          >
            <ContentCopy sx={{ fontSize: 16 }} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function BlockchainTransactionExplorerTwo() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingTransaction, setLoadingTransaction] = useState(false);

  const [error, setError] = useState("");

  const [copiedHash, setCopiedHash] = useState(false);

  const loadTransactions = async (searchValue = "") => {
    try {
      setLoadingEvents(true);
      setError("");

      const search = searchValue.trim();

      const endpoint = search
        ? `/transaction/my-history?page=1&limit=20&search=${encodeURIComponent(search)}`
        : "/transaction/my-history?page=1&limit=20";

      const response =
        await api<TransactionHistoryResponse>(endpoint);

      const transactions = Array.isArray(response?.data)
        ? response.data
        : [];

      const mappedEvents = transactions.map(transactionToEvent);

      setEvents(mappedEvents);

      if (mappedEvents.length > 0) {
        setSelectedEvent((current) => {
          const matchingCurrent = current
            ? mappedEvents.find(
                (event) => event.id === current.id,
              )
            : undefined;

          return matchingCurrent || mappedEvents[0];
        });
      } else {
        setSelectedEvent(null);
        setSelectedTransaction(null);
      }
    } catch (requestError) {
      console.error(
        "Failed to load transaction history:",
        requestError,
      );

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load transaction history.",
      );

      setEvents([]);
      setSelectedEvent(null);
      setSelectedTransaction(null);
    } finally {
      setLoadingEvents(false);
    }
  };

  const loadTransaction = async (transactionId: string) => {
    try {
      setLoadingTransaction(true);
      setError("");

      const response =
        await api<Transaction>(
          `/transaction/${encodeURIComponent(transactionId)}`,
        );

      const transaction =
        response &&
        typeof response === "object" &&
        "data" in response &&
        response.data &&
        typeof response.data === "object"
          ? (response.data as Transaction)
          : response;

      setSelectedTransaction(transaction);
    } catch (requestError) {
      console.error(
        "Failed to load transaction:",
        requestError,
      );

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load transaction details.",
      );

      setSelectedTransaction(
        selectedEvent?.transaction || null,
      );
    } finally {
      setLoadingTransaction(false);
    }
  };

  useEffect(() => {
    void loadTransactions();
  }, []);

  useEffect(() => {
    if (!selectedEvent?.transaction?.id) {
      return;
    }

    void loadTransaction(selectedEvent.transaction.id);
  }, [selectedEvent?.id]);

  const handleSearch = () => {
    void loadTransactions(query);
  };

  const filteredEvents = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return events;
    }

    return events.filter((event) =>
      [
        event.type,
        event.title,
        event.hash,
        event.transaction.reference,
        event.transaction.id,
        event.transaction.property?.property_title,
        event.transaction.property?.city,
        event.transaction.property?.state,
        event.transaction.user?.first_name,
        event.transaction.user?.last_name,
        event.transaction.user?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [events, query]);

  const transaction =
    selectedTransaction ||
    selectedEvent?.transaction ||
    null;

  const copyHash = async () => {
    const value =
      transaction?.reference ||
      transaction?.id ||
      "";

    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(true);

      window.setTimeout(() => {
        setCopiedHash(false);
      }, 1400);
    } catch {
      setCopiedHash(false);
    }
  };

  const propertyTitle =
    transaction?.property?.property_title ||
    "Property transaction";

  const transactionReference =
    transaction?.reference ||
    transaction?.id ||
    "—";

  const amount = formatAmount(
    transaction?.amount,
    transaction?.currency,
  );

  const fromValue =
    transaction?.user?.email ||
    transaction?.user_id ||
    "—";

  const toValue =
    transaction?.property_id ||
    transaction?.property?.id ||
    "—";

  const blockValue =
    transaction?.created_at
      ? new Date(transaction.created_at).toLocaleString()
      : "—";

  const gasFee = "—";
  const gasLimit = "—";
  const nonce = "—";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <div
        className="pointer-events-none fixed inset-0 -z-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 15% 50%, rgba(11,77,145,.03), transparent 25%), radial-gradient(circle at 85% 30%, rgba(11,77,145,.04), transparent 25%)",
        }}
      />

      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/95 px-5 shadow-sm backdrop-blur md:px-12">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              setMobileMenuOpen((value) => !value)
            }
            className="rounded-full p-2 text-[#00366c] transition-colors hover:bg-[#e6e8eb] active:scale-95 md:hidden"
            aria-label="Open navigation"
          >
            {mobileMenuOpen ? <Close /> : <Menu />}
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2"
            aria-label="Go to DomyHeritage home"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#00366c] text-xs font-bold text-white">
              D
            </div>

            <span className="text-lg font-bold tracking-tight text-[#00366c]">
              DomyHeritage
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate("/notifications")}
          className="rounded-full p-2 text-[#00366c] transition-colors hover:bg-[#e6e8eb] active:scale-95"
          aria-label="Notifications"
        >
          <span className="relative block h-6 w-6">
            <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-[8px] border-2 border-current" />
            <span className="absolute bottom-0.5 left-1/2 h-1 w-2 -translate-x-1/2 rounded-full bg-current" />
          </span>
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#c2c6d2] bg-white p-4 shadow-lg md:hidden">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/");
              }}
              className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
            >
              <Home fontSize="small" />
              Home
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/investment");
              }}
              className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
            >
              <Analytics fontSize="small" />
              Invest
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/wallet");
              }}
              className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
            >
              <AccountBalanceWallet fontSize="small" />
              Wallet
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/profile");
              }}
              className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
            >
              <Person fontSize="small" />
              Profile
            </button>
          </div>
        </div>
      )}

      <main className="relative z-10 mx-auto w-full max-w-[1280px] px-5 py-8 pb-28 md:px-12 md:py-10">
        <div className="mb-10">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium text-[#424751] transition-colors hover:bg-[#e6e8eb] hover:text-[#00366c]"
          >
            <ArrowBack fontSize="small" />
            Back
          </button>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-[40px] md:leading-[48px]">
            Transaction Explorer
          </h1>

          <p className="mt-1 text-base leading-7 text-[#424751] md:text-lg">
            Immutable on-chain property ledger.
          </p>
        </div>

        <div className="relative mb-10">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737782]" />

          <input
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSearch();
              }
            }}
            className="block w-full rounded-xl border border-transparent bg-[#f2f4f7] py-4 pl-11 pr-28 text-sm text-[#191c1e] shadow-sm outline-none transition-all placeholder:text-[#737782] focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-[#00366c]/10 md:text-base"
            placeholder="Search by TxHash, Address, or Block Height..."
            aria-label="Search transactions"
          />

          <button
            type="button"
            onClick={handleSearch}
            disabled={loadingEvents}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loadingEvents ? "Loading..." : "Search"}
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <ErrorOutlined sx={{ fontSize: 20 }} />

            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Unable to load transaction data
              </p>

              <p className="mt-1 break-words text-xs">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setError("");
                void loadTransactions(query);
              }}
              className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-red-800 shadow-sm hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          <section className="space-y-4 lg:col-span-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[#191c1e] md:text-2xl">
                Live Events
              </h2>

              <div className="flex items-center gap-2 text-xs font-medium text-[#00366c]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#00366c]" />
                {loadingEvents ? "Loading" : "Synced"}
              </div>
            </div>

            <div className="space-y-2">
              {loadingEvents && events.length === 0 ? (
                <>
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-[104px] animate-pulse rounded-xl border border-[#c2c6d2]/70 bg-white"
                    />
                  ))}
                </>
              ) : filteredEvents.length > 0 ? (
                filteredEvents.map((event) => (
                  <ExplorerEventCard
                    key={event.id}
                    event={event}
                    active={
                      selectedEvent?.id === event.id
                    }
                    onSelect={() =>
                      setSelectedEvent(event)
                    }
                  />
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-white p-6 text-center">
                  <Search className="mx-auto mb-2 text-[#737782]" />

                  <p className="text-sm font-semibold text-[#424751]">
                    No matching transactions
                  </p>

                  <p className="mt-1 text-xs text-[#737782]">
                    Try another transaction, address, reference,
                    or property search.
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="lg:col-span-2">
            <div className="rounded-[20px] border border-[#c2c6d2] bg-white/90 p-5 shadow-sm backdrop-blur md:p-7">
              {!transaction ? (
                <div className="flex min-h-[400px] flex-col items-center justify-center text-center">
                  <Token
                    sx={{
                      fontSize: 48,
                      color: "#737782",
                    }}
                  />

                  <h2 className="mt-4 text-xl font-semibold text-[#191c1e]">
                    No transaction selected
                  </h2>

                  <p className="mt-2 max-w-sm text-sm text-[#737782]">
                    Select a transaction from Live Events to
                    view its complete details.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-6 flex flex-col gap-4 border-b border-[#c2c6d2] pb-5 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-[#191c1e] md:text-2xl">
                        Transaction Details
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${getStatusClasses(
                            transaction.status,
                          )}`}
                        >
                          <CheckCircle sx={{ fontSize: 14 }} />
                          {getStatusLabel(
                            transaction.status,
                          )}
                        </span>

                        <span className="text-xs font-medium text-[#424751]">
                          {transaction.reference ||
                            transaction.id}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={copyHash}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0b4d91]"
                    >
                      <ContentCopy sx={{ fontSize: 18 }} />

                      {copiedHash
                        ? "Copied"
                        : "Copy Reference"}
                    </button>
                  </div>

                  {loadingTransaction && (
                    <div className="mb-5 flex items-center gap-2 rounded-lg bg-[#f2f4f7] px-4 py-3 text-xs font-medium text-[#424751]">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#00366c] border-t-transparent" />
                      Loading latest transaction details...
                    </div>
                  )}

                  <div className="space-y-5">
                    <DetailRow
                      label="TxHash:"
                      value={transactionReference}
                      copyable
                    />

                    <DetailRow
                      label="From:"
                      value={fromValue}
                    />

                    <DetailRow
                      label="To:"
                      value={toValue}
                    />

                    <div className="grid grid-cols-2 gap-4 border-t border-[#c2c6d2]/60 pt-5 md:grid-cols-4">
                      <div>
                        <div className="mb-1 text-xs font-medium text-[#424751]">
                          Value
                        </div>

                        <div className="break-words text-base font-semibold text-[#191c1e] md:text-lg">
                          {amount}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-xs font-medium text-[#424751]">
                          Gas Fee
                        </div>

                        <div className="text-base font-semibold text-[#191c1e] md:text-lg">
                          {gasFee}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-xs font-medium text-[#424751]">
                          Gas Limit
                        </div>

                        <div className="text-base font-semibold text-[#191c1e] md:text-lg">
                          {gasLimit}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-xs font-medium text-[#424751]">
                          Nonce
                        </div>

                        <div className="text-base font-semibold text-[#191c1e] md:text-lg">
                          {nonce}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[#c2c6d2]/60 pt-5">
                      <div className="mb-2 text-xs font-semibold text-[#424751]">
                        Transaction Information
                      </div>

                      <div className="grid grid-cols-1 gap-3 rounded-lg bg-[#2d3133] p-4 font-mono text-[11px] leading-5 text-[#eff1f4] md:grid-cols-2">
                        <div>
                          <span className="text-[#aeb4bd]">
                            ID:
                          </span>{" "}
                          <span className="break-all">
                            {transaction.id}
                          </span>
                        </div>

                        <div>
                          <span className="text-[#aeb4bd]">
                            Type:
                          </span>{" "}
                          {formatEventType(
                            transaction.type,
                          )}
                        </div>

                        <div>
                          <span className="text-[#aeb4bd]">
                            Property ID:
                          </span>{" "}
                          <span className="break-all">
                            {transaction.property_id ||
                              "—"}
                          </span>
                        </div>

                        <div>
                          <span className="text-[#aeb4bd]">
                            Created:
                          </span>{" "}
                          {blockValue}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[#c2c6d2]/60 pt-5">
                      <div className="mb-3 text-xs font-semibold text-[#424751]">
                        Property
                      </div>

                      <div className="rounded-xl bg-[#f2f4f7] p-4">
                        <div className="flex flex-col gap-4 sm:flex-row">
                          {transaction.property?.images?.[0]
                            ?.url ? (
                            <img
                              src={
                                transaction.property.images[0]
                                  .url
                              }
                              alt={propertyTitle}
                              className="h-24 w-full rounded-lg object-cover sm:w-32"
                            />
                          ) : (
                            <div className="flex h-24 w-full items-center justify-center rounded-lg bg-[#e6e8eb] text-[#737782] sm:w-32">
                              <Home />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#191c1e]">
                              {propertyTitle}
                            </p>

                            <p className="mt-1 text-sm text-[#424751]">
                              {[
                                transaction.property?.city,
                                transaction.property?.state,
                              ]
                                .filter(Boolean)
                                .join(", ") ||
                                "Property location unavailable"}
                            </p>

                            {transaction.property?.price !==
                              undefined && (
                              <p className="mt-2 text-sm font-semibold text-[#00366c]">
                                {formatAmount(
                                  transaction.property
                                    .price,
                                  transaction.currency,
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {transaction.escrow && (
                      <div className="border-t border-[#c2c6d2]/60 pt-5">
                        <div className="mb-3 text-xs font-semibold text-[#424751]">
                          Escrow
                        </div>

                        <div className="rounded-xl bg-[#f2f4f7] p-4">
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                              <p className="text-[11px] font-medium text-[#737782]">
                                Status
                              </p>

                              <p className="mt-1 text-sm font-semibold text-[#191c1e]">
                                {getStatusLabel(
                                  transaction.escrow
                                    .status,
                                )}
                              </p>
                            </div>

                            <div>
                              <p className="text-[11px] font-medium text-[#737782]">
                                Created
                              </p>

                              <p className="mt-1 text-sm font-semibold text-[#191c1e]">
                                {transaction.escrow
                                  .created_at
                                  ? new Date(
                                      transaction.escrow.created_at,
                                    ).toLocaleString()
                                  : "—"}
                              </p>
                            </div>

                            <div>
                              <p className="text-[11px] font-medium text-[#737782]">
                                Released
                              </p>

                              <p className="mt-1 text-sm font-semibold text-[#191c1e]">
                                {transaction.escrow
                                  .released_at
                                  ? new Date(
                                      transaction.escrow.released_at,
                                    ).toLocaleString()
                                  : "—"}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl bg-[#f2f4f7] px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#191c1e]">
                          Selected transaction
                        </p>

                        <p className="mt-0.5 truncate text-xs text-[#424751]">
                          {formatEventType(
                            transaction.type,
                            transaction.status,
                          )}{" "}
                          · {propertyTitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={copyHash}
                        className="ml-3 inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#00366c] transition-colors hover:bg-white"
                      >
                        <ContentCopy
                          sx={{ fontSize: 15 }}
                        />

                        {copiedHash
                          ? "Copied"
                          : "Copy TxHash"}
                      </button>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            `https://domychain.example/tx/${encodeURIComponent(
                              transaction.id,
                            )}`,
                            "_blank",
                            "noopener,noreferrer",
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] px-4 py-2.5 text-sm font-semibold text-[#00366c] transition-colors hover:bg-[#00366c] hover:text-white"
                      >
                        View on DomyChain
                        <OpenInNew sx={{ fontSize: 18 }} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
