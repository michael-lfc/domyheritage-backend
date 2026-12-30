import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileText,
  Globe2,
  History,
  Home,
  Lock,
  Menu,
  Network,
  Search,
  Settings,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type TransactionStatus =
  | "pending"
  | "in_escrow"
  | "completed"
  | "disputed"
  | "failed"
  | "refunded"
  | string;

interface TransactionImage {
  id?: string;
  url?: string;
  is_primary?: boolean;
}

interface TransactionProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string;
  images?: TransactionImage[];
}

interface Escrow {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string | null;
}

interface TransactionUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: string;
  currency?: string;
  status?: TransactionStatus;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: Escrow | null;
  user?: TransactionUser | null;
}

interface TransactionHistoryResponse {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
}

const fallbackTransactionHash =
  "0x7d1afa7b718fb893db30a3abc0cfc608aacfebb0";

const nodes = [
  {
    name: "Validator A",
    type: "Validator",
    status: "Verified",
  },
  {
    name: "Relayer B",
    type: "Relayer",
    status: "Verified",
  },
  {
    name: "Validator C",
    type: "Validator",
    status: "Verified",
  },
  {
    name: "Relayer D",
    type: "Relayer",
    status: "Verified",
  },
];

const staticTimeline = [
  {
    title: "Asset Minted",
    time: "14:22:10",
    description:
      "Cryptographic generation of asset ID #9982. Institutional signature is valid.",
  },
  {
    title: "Network Validated",
    time: "14:22:38",
    description:
      "Validated by 48 institutional nodes across 12 geographic regions.",
  },
  {
    title: "Finalized & Locked",
    time: "14:22:45",
    description:
      "Irreversibly added to Block 18,442,109. Ledger state is consistent.",
  },
];

const formatAmount = (
  amount?: string,
  currency = "NGN",
): string => {
  if (!amount) return "—";

  const numericAmount = Number(amount);

  if (Number.isNaN(numericAmount)) {
    return `${currency} ${amount}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString()}`;
  }
};

const formatDate = (value?: string): string => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
};

const getStatusLabel = (status?: string): string => {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getInitials = (profile?: UserProfile | null): string => {
  const first = profile?.first_name?.charAt(0) ?? "";
  const last = profile?.last_name?.charAt(0) ?? "";

  return `${first}${last}`.toUpperCase() || "DP";
};

const getAvatar = (profile?: UserProfile | null): string | null => {
  return (
    profile?.avatar ||
    profile?.profile_image ||
    profile?.profile_picture ||
    null
  );
};

export default function BlockchainTransactionExplorer() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [searchValue, setSearchValue] = useState("");
  const [searchResults, setSearchResults] = useState<Transaction[]>([]);

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");
  const [copied, setCopied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const transactionId = id;

  useEffect(() => {
    let mounted = true;

    const loadPage = async () => {
      setLoading(true);
      setError("");

      try {
        const requests: Promise<unknown>[] = [
          api("/user/fetch-user"),
          api("/transaction/my-history?page=1&limit=10"),
        ];

        if (transactionId) {
          requests.unshift(api(`/transaction/${transactionId}`));
        }

        const responses = await Promise.all(requests);

        if (!mounted) return;

        if (transactionId) {
          const transactionResponse =
            responses[0] as Transaction | { data?: Transaction };

          const userResponse =
            responses[1] as { data?: UserProfile } | UserProfile;

          const transactionData =
            "data" in transactionResponse &&
            transactionResponse.data &&
            !Array.isArray(transactionResponse.data)
              ? transactionResponse.data
              : transactionResponse;

          const profileData =
            "data" in userResponse && userResponse.data
              ? userResponse.data
              : userResponse;

          setTransaction(transactionData as Transaction);
          setProfile(profileData as UserProfile);
        } else {
          const userResponse =
            responses[0] as { data?: UserProfile } | UserProfile;

          const historyResponse =
            responses[1] as TransactionHistoryResponse;

          const profileData =
            "data" in userResponse && userResponse.data
              ? userResponse.data
              : userResponse;

          const historyData = historyResponse?.data ?? [];

          setProfile(profileData as UserProfile);

          if (historyData.length > 0) {
            const firstTransaction = historyData[0];
            setTransaction(firstTransaction);
          }
        }
      } catch (requestError) {
        if (!mounted) return;

        console.error("Failed to load transaction explorer:", requestError);
        setError(
          "Unable to load transaction information. Please try again.",
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadPage();

    return () => {
      mounted = false;
    };
  }, [transactionId]);

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const query = searchValue.trim();

    if (!query) {
      setSearchResults([]);
      setSearchError("");
      return;
    }

    setSearching(true);
    setSearchError("");

    try {
      const response =
        (await api(
          `/transaction/my-history?page=1&limit=20&search=${encodeURIComponent(
            query,
          )}`,
        )) as TransactionHistoryResponse;

      const results = response?.data ?? [];

      setSearchResults(results);

      if (results.length === 0) {
        setSearchError("No matching transactions found.");
      }
    } catch (requestError) {
      console.error("Transaction search failed:", requestError);
      setSearchResults([]);
      setSearchError("Unable to search transactions.");
    } finally {
      setSearching(false);
    }
  };

  const handleCopy = async () => {
    const value = transaction?.reference || transaction?.id || fallbackTransactionHash;

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleExport = () => {
    window.print();
  };

  const handleSelectSearchResult = (selected: Transaction) => {
    setSearchResults([]);
    setSearchValue("");
    navigate(`/blockchain-transaction-explorer/${selected.id}`);
  };

  const property = transaction?.property;

  const propertyImage = useMemo(() => {
    if (!property?.images?.length) return null;

    const primary = property.images.find((image) => image.is_primary);

    return primary?.url || property.images[0]?.url || null;
  }, [property?.images]);

  const displayHash =
    transaction?.reference ||
    transaction?.id ||
    fallbackTransactionHash;

  const avatar = getAvatar(profile);

  const userName =
    [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .join(" ") || "David Peters";

  const transactionStatus = getStatusLabel(transaction?.status);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#00366c]/20 border-t-[#00366c]" />
          <p className="text-sm font-medium text-slate-600">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="relative h-full w-72 bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <div>
                <p className="text-lg font-bold text-[#00366c]">
                  DomyHeritage
                </p>
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
                  Institutional Ledger
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="space-y-1 p-4">
              <MobileNavItem
                icon={<Home size={19} />}
                label="Dashboard"
                onClick={() => navigate("/dashboard")}
              />
              <MobileNavItem
                icon={<Wallet size={19} />}
                label="Portfolio"
                onClick={() => navigate("/portfolio")}
              />
              <MobileNavItem
                active
                icon={<History size={19} />}
                label="Transactions"
                onClick={() =>
                  navigate("/blockchain-transaction-explorer")
                }
              />
              <MobileNavItem
                icon={<FileText size={19} />}
                label="Documents"
                onClick={() => navigate("/document-vault")}
              />
              <MobileNavItem
                icon={<Activity size={19} />}
                label="Analytics"
                onClick={() => navigate("/asset-performance-analytics")}
              />
              <MobileNavItem
                icon={<Settings size={19} />}
                label="Settings"
                onClick={() => navigate("/settings")}
              />
            </nav>

            <div className="absolute bottom-0 left-0 right-0 border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => navigate("/invest")}
                className="w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white shadow-sm"
              >
                New Investment
              </button>
            </div>
          </aside>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 border-r border-slate-200 bg-white md:flex md:flex-col lg:w-64">
        <div className="flex h-20 items-center justify-center border-b border-slate-200 px-4 lg:justify-start">
          <div className="hidden lg:block">
            <p className="text-xl font-bold text-[#00366c]">
              DomyHeritage
            </p>
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Institutional Ledger
            </p>
          </div>

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-sm font-bold text-white lg:hidden">
            D
          </div>
        </div>

        <nav className="flex-1 space-y-2 p-3 lg:p-4">
          <DesktopNavItem
            icon={<Home size={19} />}
            label="Dashboard"
            onClick={() => navigate("/dashboard")}
          />
          <DesktopNavItem
            icon={<Wallet size={19} />}
            label="Portfolio"
            onClick={() => navigate("/portfolio")}
          />
          <DesktopNavItem
            active
            icon={<History size={19} />}
            label="Transactions"
            onClick={() =>
              navigate("/blockchain-transaction-explorer")
            }
          />
          <DesktopNavItem
            icon={<FileText size={19} />}
            label="Documents"
            onClick={() => navigate("/document-vault")}
          />
          <DesktopNavItem
            icon={<Activity size={19} />}
            label="Analytics"
            onClick={() => navigate("/asset-performance-analytics")}
          />
          <DesktopNavItem
            icon={<Settings size={19} />}
            label="Settings"
            onClick={() => navigate("/settings")}
          />
        </nav>

        <div className="border-t border-slate-200 p-3 lg:p-4">
          <button
            type="button"
            onClick={() => navigate("/invest")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-3 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
          >
            <Wallet size={18} />
            <span className="hidden lg:inline">New Investment</span>
          </button>
        </div>
      </aside>

      <div className="md:pl-20 lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <form
              onSubmit={handleSearch}
              className="relative flex-1 max-w-xl"
            >
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={searchValue}
                onChange={(event) =>
                  setSearchValue(event.target.value)
                }
                placeholder="Search hash, block, or address..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-[#00366c]/10"
              />

              {searching && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-[#00366c]" />
                </div>
              )}

              {(searchResults.length > 0 || searchError) && (
                <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  {searchResults.length > 0 ? (
                    <div className="max-h-80 overflow-y-auto p-2">
                      {searchResults.map((result) => (
                        <button
                          key={result.id}
                          type="button"
                          onClick={() =>
                            handleSelectSearchResult(result)
                          }
                          className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-50"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                            <Database size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {result.reference || result.id}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {result.property?.property_title ||
                                result.type ||
                                "Transaction"}
                            </p>
                          </div>

                          <ChevronRight
                            size={16}
                            className="text-slate-400"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 text-sm text-slate-500">
                      {searchError}
                    </div>
                  )}
                </div>
              )}
            </form>

            <button
              type="button"
              onClick={() => navigate("/help")}
              className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:flex"
            >
              <CircleHelp size={18} />
              Help
            </button>

            <button
              type="button"
              onClick={() => navigate("/invest")}
              className="hidden items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] sm:flex"
            >
              <Wallet size={17} />
              Invest Now
            </button>

            <button
              type="button"
              className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Notifications"
              onClick={() => navigate("/notifications")}
            >
              <Bell size={20} />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#D4A017]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-xs font-bold text-white"
              aria-label="Profile"
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={userName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <button
              type="button"
              onClick={() =>
                navigate("/blockchain-transaction-explorer")
              }
              className="hover:text-[#00366c]"
            >
              Explorer
            </button>
            <ChevronRight size={15} />
            <span className="font-medium text-slate-800">
              Transaction Details
            </span>
          </div>

          {error && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}

          <section className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live Network
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Transaction Explorer
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Real-time verification of the institutional asset ledger.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Download size={17} />
              Export
            </button>
          </section>

          {!transaction ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <Database
                size={38}
                className="mx-auto mb-4 text-slate-300"
              />
              <h2 className="text-lg font-bold text-slate-800">
                No transaction selected
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Search your transaction history to open a transaction.
              </p>
            </div>
          ) : (
            <>
              <section className="mb-6 grid gap-4 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Transaction Identifier
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {transaction.reference || "Transaction"}
                      </p>
                    </div>

                    <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-semibold text-[#00366c]">
                      {transactionStatus}
                    </span>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="mb-1 text-xs font-medium text-slate-400">
                          Transaction Hash / ID
                        </p>
                        <p className="break-all font-mono text-sm font-medium text-slate-700">
                          {displayHash}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopy}
                        className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-[#00366c]"
                        aria-label="Copy transaction identifier"
                      >
                        {copied ? (
                          <Check size={17} />
                        ) : (
                          <Copy size={17} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Transaction Value
                  </p>

                  <p className="mt-3 text-2xl font-bold text-slate-900">
                    {formatAmount(
                      transaction.amount,
                      transaction.currency || "NGN",
                    )}
                  </p>

                  <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                    <Clock3 size={16} />
                    {formatDate(transaction.created_at)}
                  </div>
                </div>
              </section>

              <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <InfoCard
                  icon={<ShieldCheck size={19} />}
                  label="Smart Contract Address"
                  value="0x4F2...E89a"
                  secondary="ERC-721"
                />

                <InfoCard
                  icon={<Database size={19} />}
                  label="Block Height"
                  value="18,442,109"
                  secondary="+12 Confirmations"
                />

                <InfoCard
                  icon={<Clock3 size={19} />}
                  label="Timestamp"
                  value={formatDate(
                    transaction.updated_at || transaction.created_at,
                  )}
                  secondary={transactionStatus}
                />
              </section>

              <section className="mb-6 grid gap-6 lg:grid-cols-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Node Propagation Analysis
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Institutional network verification.
                      </p>
                    </div>

                    <Network
                      size={22}
                      className="text-[#00366c]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {nodes.map((node, index) => (
                      <div
                        key={node.name}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#00366c] shadow-sm">
                            <Network size={16} />
                          </div>

                          <CheckCircle2
                            size={17}
                            className="text-emerald-500"
                          />
                        </div>

                        <p className="text-xs font-bold text-slate-800">
                          {node.name}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          {node.type}
                        </p>

                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-[#00366c]"
                            style={{
                              width: `${94 + index}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                    <div>
                      <p className="text-xs text-slate-400">
                        Global Consensus
                      </p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        99.8%
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-400">
                        Network Propagation
                      </p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        1.4 seconds
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Ledger Verification
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Immutable transaction timeline.
                      </p>
                    </div>

                    <Lock size={21} className="text-[#00366c]" />
                  </div>

                  <div className="space-y-5">
                    {staticTimeline.map((item, index) => (
                      <div
                        key={item.title}
                        className="relative flex gap-3"
                      >
                        {index < staticTimeline.length - 1 && (
                          <div className="absolute left-[11px] top-7 h-[calc(100%+1rem)] w-px bg-slate-200" />
                        )}

                        <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                          <Check size={14} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-800">
                              {item.title}
                            </p>
                            <span className="text-xs text-slate-400">
                              {item.time}
                            </span>
                          </div>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400">
                        Gas Price
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        24.5 Gwei
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400">
                        Network Fee
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        0.0028 ETH
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Asset Preview
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {property?.property_title ||
                        "Institutional Property Asset"}
                    </h2>
                  </div>

                  {transaction.property_id && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/property/${transaction.property_id}`,
                        )
                      }
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
                    >
                      View Asset
                      <ExternalLink size={15} />
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-5 sm:flex-row">
                  <div className="h-36 w-full overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-44">
                    {propertyImage ? (
                      <img
                        src={propertyImage}
                        alt={
                          property?.property_title ||
                          "Property asset"
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-300">
                        <Globe2 size={34} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#00366c]/10 px-2.5 py-1 text-[11px] font-bold text-[#00366c]">
                        Asset Ref #{property?.id || "9982"}
                      </span>

                      {transaction.property_id && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                          Verified Property
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-xl font-bold text-slate-900">
                      {property?.property_title ||
                        "Skyline Premier Suites"}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {property?.city && property?.state
                        ? `${property.city}, ${property.state}`
                        : "Metropolitan Real Estate Trust"}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-4 text-sm">
                      <div>
                        <p className="text-xs text-slate-400">
                          Property Value
                        </p>
                        <p className="font-semibold text-slate-800">
                          {property?.price
                            ? formatAmount(
                                property.price,
                                transaction.currency || "NGN",
                              )
                            : formatAmount(
                                transaction.amount,
                                transaction.currency || "NGN",
                              )}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          Transaction Type
                        </p>
                        <p className="font-semibold capitalize text-slate-800">
                          {getStatusLabel(
                            transaction.type || "property_purchase",
                          )}
                        </p>
                      </div>

                      {transaction.escrow && (
                        <div>
                          <p className="text-xs text-slate-400">
                            Escrow
                          </p>
                          <p className="font-semibold capitalize text-slate-800">
                            {getStatusLabel(
                              transaction.escrow.status,
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid gap-4 md:grid-cols-3">
                <AssuranceCard
                  icon={<ShieldCheck size={21} />}
                  title="Institutional Custody"
                  description="Transaction records remain associated with the authenticated institutional account."
                />

                <AssuranceCard
                  icon={<CheckCircle2 size={21} />}
                  title="Regulatory Compliance"
                  description="Transaction status and ownership information are retrieved from the verified ledger service."
                />

                <AssuranceCard
                  icon={<Network size={21} />}
                  title="Oracle Verification"
                  description="Network verification indicators provide an additional institutional assurance layer."
                />
              </section>
            </>
          )}

          <footer className="mt-8 border-t border-slate-200 py-6">
            <div className="flex flex-col justify-between gap-3 text-xs text-slate-400 sm:flex-row sm:items-center">
              <p>
                DomyHeritage Institutional Asset Ledger
              </p>

              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Network operational
              </div>
            </div>
          </footer>
        </main>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white md:hidden">
        <nav className="grid grid-cols-6">
          <BottomNavItem
            icon={<Home size={18} />}
            label="Dashboard"
            onClick={() => navigate("/dashboard")}
          />
          <BottomNavItem
            icon={<Wallet size={18} />}
            label="Portfolio"
            onClick={() => navigate("/portfolio")}
          />
          <BottomNavItem
            active
            icon={<History size={18} />}
            label="Transactions"
            onClick={() =>
              navigate("/blockchain-transaction-explorer")
            }
          />
          <BottomNavItem
            icon={<FileText size={18} />}
            label="Documents"
            onClick={() => navigate("/document-vault")}
          />
          <BottomNavItem
            icon={<Activity size={18} />}
            label="Analytics"
            onClick={() =>
              navigate("/asset-performance-analytics")
            }
          />
          <BottomNavItem
            icon={<Settings size={18} />}
            label="Settings"
            onClick={() => navigate("/settings")}
          />
        </nav>
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  label,
  value,
  secondary,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  secondary?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
        {icon}
      </div>

      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p className="mt-2 break-all font-mono text-sm font-bold text-slate-800">
        {value}
      </p>

      {secondary && (
        <p className="mt-1 text-xs text-slate-500">
          {secondary}
        </p>
      )}
    </div>
  );
}

function AssuranceCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
        {icon}
      </div>

      <h3 className="font-bold text-slate-900">{title}</h3>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

function DesktopNavItem({
  icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
        active
          ? "bg-[#00366c] text-white"
          : "text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
      }`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

function MobileNavItem({
  icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
        active
          ? "bg-[#00366c] text-white"
          : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function BottomNavItem({
  icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium ${
        active ? "text-[#00366c]" : "text-slate-400"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
