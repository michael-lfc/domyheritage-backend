import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  FileCheck2,
  Fingerprint,
  Headphones,
  History,
  KeyRound,
  LockKeyhole,
  Menu,
  Network,
  RefreshCw,
  ShieldCheck,
  ShieldEllipsis,
  WalletCards,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

type SignerStatus = "confirmed" | "pending";

interface Signer {
  role: string;
  description: string;
  status: SignerStatus;
}

interface LogEntry {
  time: string;
  message: string;
  active?: boolean;
}

interface EscrowTransactionProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
}

interface EscrowTransactionUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface EscrowTransaction {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  property?: EscrowTransactionProperty;
  user?: EscrowTransactionUser;
}

interface EscrowData {
  id?: string;
  transaction_id?: string;
  status?: string;
  released_at?: string | null;
  created_at?: string;
  transaction?: EscrowTransaction;
}

interface EscrowResponse {
  success?: boolean;
  data?: EscrowData;
}

const signers: Signer[] = [
  {
    role: "Compliance Officer",
    description: "Authorized via RSA",
    status: "confirmed",
  },
  {
    role: "Legal Representative",
    description: "Authorized via RSA",
    status: "confirmed",
  },
  {
    role: "Asset Custodian",
    description: "Awaiting Verification",
    status: "pending",
  },
];

const releaseTriggers = [
  { label: "KYC/AML Clearance", complete: true },
  { label: "AML Compliance Verification", complete: true },
  { label: "Compliance Clearance", complete: false },
  { label: "Deed Verification", complete: false },
];

const initialLogs: LogEntry[] = [
  { time: "14:22:01", message: "Handshake successful: Node #092" },
  { time: "14:22:04", message: "RSA-4096 payload encrypted" },
  { time: "14:22:10", message: "Signature 1/3: Verified (Officer A)" },
  { time: "14:23:45", message: "Signature 2/3: Verified (Officer B)" },
  {
    time: "14:25:00",
    message: "Awaiting final custodian ping...",
    active: true,
  },
];

const liveMessages = [
  "Syncing ledger hash...",
  "Validating node integrity...",
  "Escrow contract heartbeat active",
  "Checking compliance database...",
];

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatAmount(
  amount: string | number | undefined,
  currency: string | undefined,
) {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

  const numericAmount =
    typeof amount === "number"
      ? amount
      : Number(String(amount).replace(/,/g, ""));

  if (!Number.isFinite(numericAmount)) {
    return `${amount} ${currency || ""}`.trim();
  }

  try {
    return `${new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount)} ${currency || ""}`.trim();
  } catch {
    return `${numericAmount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency || ""}`.trim();
  }
}

function formatEscrowStatus(status: string | undefined) {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatPropertyPrice(
  price: string | number | undefined,
  currency: string | undefined,
) {
  if (price === undefined || price === null || price === "") {
    return "—";
  }

  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price).replace(/,/g, ""));

  if (!Number.isFinite(numericPrice)) {
    return `${price} ${currency || ""}`.trim();
  }

  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numericPrice)} ${currency || ""}`.trim();
}

function StatusIcon({
  complete,
  pending = false,
}: {
  complete: boolean;
  pending?: boolean;
}) {
  if (complete) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#795900]/15 text-[#795900]">
        <Check className="h-3.5 w-3.5 stroke-[3]" />
      </span>
    );
  }

  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
        pending
          ? "border-[#795900] bg-[#795900]/10 text-[#795900]"
          : "border-[#c2c6d2] bg-[#e0e3e6]"
      }`}
    >
      {pending && <Clock3 className="h-3.5 w-3.5" />}
    </span>
  );
}

export default function EscrowAuthorizationHold() {
  const navigate = useNavigate();
  const { transactionId } = useParams<{ transactionId: string }>();

  const [escrow, setEscrow] = useState<EscrowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);
  const [copied, setCopied] = useState(false);
  const [showOverride, setShowOverride] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    let cancelled = false;

    const fetchEscrow = async () => {
      if (!transactionId) {
        setLoading(false);
        setErrorMessage("No transaction ID was provided.");
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");

        const response = await api<EscrowResponse>(
          `/escrow/${encodeURIComponent(transactionId)}`,
        );

        if (cancelled) {
          return;
        }

        setEscrow(response?.data ?? null);
        setLastUpdated(new Date());
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : "Unable to load escrow details.";

        setErrorMessage(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchEscrow();

    return () => {
      cancelled = true;
    };
  }, [transactionId]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const message =
        liveMessages[Math.floor(Math.random() * liveMessages.length)];

      setLogs((current) => {
        const next = [
          ...current.map((entry) => ({ ...entry, active: false })),
          {
            time: formatTime(new Date()),
            message,
            active: true,
          },
        ];

        return next.slice(-6);
      });

      setLastUpdated(new Date());
    }, 8000);

    return () => window.clearInterval(interval);
  }, []);

  const transaction = escrow?.transaction;
  const property = transaction?.property;
  const user = transaction?.user;

  const escrowId = escrow?.id || "—";
  const propertyTitle = property?.property_title || "Property acquisition";
  const transactionAmount = formatAmount(
    transaction?.amount,
    transaction?.currency,
  );

  const progress = useMemo(() => {
    const confirmed = signers.filter(
      (signer) => signer.status === "confirmed",
    ).length;

    return Math.round((confirmed / signers.length) * 100);
  }, []);

  const copyEscrowId = async () => {
    if (!escrow?.id) {
      return;
    }

    try {
      await navigator.clipboard.writeText(escrow.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const goTo = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] selection:bg-[#ffc641] selection:text-[#261a00]">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 md:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMenuOpen((value) => !value)}
              className="rounded-lg p-2 text-[#424751] transition hover:bg-[#eceef1] md:hidden"
            >
              {menuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => goTo("/dashboard")}
              className="flex items-center gap-2"
              aria-label="Go to dashboard"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-xl font-extrabold tracking-tight text-[#00366c]">
                DomyHeritage
              </span>
            </button>
          </div>

          <div className="hidden items-center gap-8 md:flex">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="text-sm font-semibold text-[#424751] transition hover:text-[#00366c]"
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => navigate("/investment")}
              className="text-sm font-semibold text-[#424751] transition hover:text-[#00366c]"
            >
              Portfolio
            </button>

            <button
              type="button"
              onClick={() =>
                transactionId
                  ? navigate(`/escrow-authorization-hold/${transactionId}`)
                  : navigate("/escrow-authorization-hold")
              }
              className="text-sm font-semibold text-[#00366c]"
            >
              Vault
            </button>

            <button
              type="button"
              onClick={() => navigate("/explore-properties")}
              className="text-sm font-semibold text-[#424751] transition hover:text-[#00366c]"
            >
              Market
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => navigate("/notifications")}
              className="rounded-full p-2 text-[#424751] transition hover:bg-[#eceef1]"
            >
              <span className="relative block">
                <Network className="h-5 w-5" />
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#795900]" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              aria-label="Open profile"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#eceef1]"
            >
              <span className="text-sm font-bold text-[#00366c]">DP</span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-[#c2c6d2] bg-white px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-semibold">
              <button
                type="button"
                onClick={() => goTo("/dashboard")}
                className="text-left text-[#424751]"
              >
                Home
              </button>

              <button
                type="button"
                onClick={() => goTo("/investment")}
                className="text-left text-[#424751]"
              >
                Portfolio
              </button>

              <button
                type="button"
                onClick={() =>
                  transactionId
                    ? goTo(`/escrow-authorization-hold/${transactionId}`)
                    : goTo("/escrow-authorization-hold")
                }
                className="text-left text-[#00366c]"
              >
                Vault
              </button>

              <button
                type="button"
                onClick={() => goTo("/explore-properties")}
                className="text-left text-[#424751]"
              >
                Market
              </button>
            </div>
          </div>
        )}
      </nav>

      <main className="mx-auto max-w-[1280px] px-5 py-8 pb-28 md:px-12 md:py-12 md:pb-12">
        {/* API Error */}
        {errorMessage && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#ffdad6] bg-[#fff8f7] p-4 text-sm text-[#ba1a1a]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">Unable to load escrow details</p>
              <p className="mt-1">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#ffc641] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#261a00]">
                Secure Escrow
              </span>

              <button
                type="button"
                onClick={copyEscrowId}
                disabled={!escrow?.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#c2c6d2] bg-white px-3 py-1 text-xs font-medium text-[#424751] transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                ID: {loading ? "Loading..." : escrowId}
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px]">
              Capital Transfer in Progress
            </h1>

            <p className="mt-3 max-w-2xl text-base leading-7 text-[#424751] sm:text-lg">
              Transfer of funds for{" "}
              <span className="font-semibold text-[#191c1e]">
                “{loading ? "Loading property..." : propertyTitle}”
              </span>{" "}
              acquisition. Assets are currently held in a secure digital vault
              awaiting final authorization.
            </p>

            {transaction?.reference && (
              <div className="mt-3 text-xs font-semibold text-[#737782]">
                Transaction reference:{" "}
                <span className="text-[#00366c]">
                  {transaction.reference}
                </span>
              </div>
            )}
          </div>

          <div className="w-full rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:max-w-xs">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#424751]">
              Transfer Amount
            </div>

            <div className="text-2xl font-extrabold text-[#795900] sm:text-3xl">
              {loading ? "Loading..." : transactionAmount}
            </div>

            {transaction?.status && (
              <div className="mt-1 text-xs font-semibold text-[#424751]">
                Status: {formatEscrowStatus(transaction.status)}
              </div>
            )}
          </div>
        </header>

        {/* Main Bento Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="flex flex-col gap-6 lg:col-span-8">
            {/* Multi-sig */}
            <div className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm">
              <div className="p-5 sm:p-6">
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <LockKeyhole className="h-5 w-5 text-[#00366c]" />
                      <h2 className="text-xl font-bold text-[#00366c] sm:text-2xl">
                        Multi-Sig Authorization
                      </h2>
                    </div>

                    <p className="mt-1 text-sm text-[#424751] sm:text-base">
                      2 of 3 valid signatures confirmed. Final release pending.
                    </p>
                  </div>

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91] text-white shadow-lg">
                    <KeyRound className="h-6 w-6" />
                  </div>
                </div>

                <div className="mb-6">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#424751]">
                    <span>Authorization progress</span>
                    <span>{progress}%</span>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-[#e0e3e6]">
                    <div
                      className="h-full rounded-full bg-[#795900] transition-all duration-700"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {signers.map((signer) => {
                    const confirmed = signer.status === "confirmed";

                    return (
                      <div
                        key={signer.role}
                        className={`flex items-center gap-3 rounded-xl border p-3 ${
                          confirmed
                            ? "border-[#f6be39] bg-[#795900]/5"
                            : "border-[#c2c6d2] bg-[#eceef1]/50"
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                            confirmed
                              ? "bg-[#795900] text-white"
                              : "border-2 border-dashed border-[#737782] text-[#737782]"
                          }`}
                        >
                          {confirmed ? (
                            <Check className="h-5 w-5 stroke-[3]" />
                          ) : (
                            <Clock3 className="h-5 w-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#191c1e]">
                            {signer.role}
                          </div>

                          <div
                            className={`mt-0.5 text-xs font-medium ${
                              confirmed
                                ? "text-[#795900]"
                                : "text-[#424751]"
                            }`}
                          >
                            {signer.description}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Secure Vault */}
            <div className="relative min-h-[330px] overflow-hidden rounded-[20px] bg-[radial-gradient(circle_at_top_right,_#00366c_0%,_#0b4d91_42%,_#191c1e_100%)] p-6 text-white sm:p-8">
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-[#ffc641]/10 blur-3xl" />

              <div className="relative z-10 flex min-h-[280px] flex-col items-center justify-center text-center">
                <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-white/10 bg-white/10 shadow-2xl backdrop-blur">
                  <ShieldEllipsis className="h-12 w-12 text-[#ffdfa0]" />
                </div>

                <h3 className="text-2xl font-extrabold text-[#ffdfa0] sm:text-3xl">
                  Secure Vault
                  {escrow?.id ? ` #${escrow.id.slice(0, 8)}` : ""}
                </h3>

                <p className="mt-2 max-w-xl text-sm leading-6 text-[#d5e3ff] sm:text-base">
                  Your capital is isolated in a secure transaction enclave with
                  continuous monitoring and multi-factor authorization.
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 backdrop-blur">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    <span className="text-[11px] font-bold tracking-wide">
                      LIVE MONITORING
                    </span>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 backdrop-blur">
                    <ShieldCheck className="h-4 w-4 text-[#ffdfa0]" />
                    <span className="text-[11px] font-bold tracking-wide">
                      AUDIT PROTECTED
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Security details */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex gap-4 rounded-[20px] border border-[#c2c6d2] bg-white p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e6e8eb] text-[#00366c]">
                  <Fingerprint className="h-6 w-6" />
                </div>

                <div>
                  <h4 className="font-semibold text-[#191c1e]">
                    Encryption Standard
                  </h4>

                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                    RSA-4096 asymmetric encryption with AES-256 wrapping for
                    transactional payloads.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 rounded-[20px] border border-[#c2c6d2] bg-white p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e6e8eb] text-[#00366c]">
                  <History className="h-6 w-6" />
                </div>

                <div>
                  <h4 className="font-semibold text-[#191c1e]">Audit Trail</h4>

                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                    Immutable transaction history records authorization and
                    verification events.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="flex flex-col gap-6 lg:col-span-4">
            {/* Release triggers */}
            <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-[#00366c]" />
                <h3 className="text-xl font-bold text-[#00366c]">
                  Release Triggers
                </h3>
              </div>

              <div className="space-y-4">
                {releaseTriggers.map((trigger, index) => (
                  <div key={trigger.label} className="flex items-center gap-3">
                    <StatusIcon
                      complete={trigger.complete}
                      pending={index === 2}
                    />

                    <span
                      className={`text-sm ${
                        trigger.complete
                          ? "font-medium text-[#191c1e]"
                          : "text-[#424751]"
                      }`}
                    >
                      {trigger.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-[#c2c6d2] pt-5">
                <button
                  type="button"
                  onClick={() => setShowOverride(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] active:scale-[0.98]"
                >
                  <KeyRound className="h-4 w-4" />
                  Force Manual Override
                </button>

                <p className="mt-2 px-3 text-center text-[10px] leading-4 text-[#737782]">
                  Manual override requires physical token authentication from
                  three executive officers.
                </p>
              </div>
            </div>

            {/* Live logs */}
            <div className="flex-1 rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Network className="h-5 w-5 text-[#00366c]" />
                  <h3 className="text-xl font-bold text-[#00366c]">
                    Live Logs
                  </h3>
                </div>

                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  LIVE
                </span>
              </div>

              <div className="space-y-3 font-mono text-[11px] leading-5">
                {logs.map((log, index) => (
                  <div
                    key={`${log.time}-${index}-${log.message}`}
                    className={`flex gap-2 ${
                      log.active ? "text-[#191c1e]" : "text-[#737782]"
                    }`}
                  >
                    <span className="shrink-0 font-semibold text-[#795900]">
                      [{log.time}]
                    </span>

                    <span className={log.active ? "italic" : ""}>
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#c2c6d2] pt-4 text-[10px] text-[#737782]">
                <span>Last sync {formatTime(lastUpdated)}</span>
                <RefreshCw className="h-3.5 w-3.5" />
              </div>
            </div>

            {/* Support */}
            <div className="rounded-[20px] border border-[#f6be39] bg-[#795900]/5 p-5">
              <div className="mb-2 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ffc641] text-[#261a00]">
                  <Headphones className="h-4 w-4" />
                </div>

                <span className="text-sm font-bold text-[#5c4300]">
                  Transfer Support
                </span>
              </div>

              <p className="mb-4 text-xs leading-5 text-[#424751]">
                Dedicated escrow concierge available for assistance with
                high-value capital transfers.
              </p>

              <button
                type="button"
                onClick={() => navigate("/help")}
                className="inline-flex items-center gap-1 text-sm font-bold text-[#795900] hover:underline"
              >
                Speak with an Expert
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>

        {/* Backend transaction details */}
        {transaction && (
          <div className="mt-6 rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[#00366c]" />
              <h3 className="text-xl font-bold text-[#00366c]">
                Transaction Details
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                  Reference
                </div>
                <div className="mt-1 break-all text-sm font-semibold text-[#191c1e]">
                  {transaction.reference || "—"}
                </div>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                  Transaction Status
                </div>
                <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                  {formatEscrowStatus(transaction.status)}
                </div>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                  Property
                </div>
                <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                  {propertyTitle}
                </div>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                  Property Price
                </div>
                <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                  {formatPropertyPrice(
                    property?.price,
                    transaction.currency,
                  )}
                </div>
              </div>
            </div>

            {(property?.city || property?.state || user?.email) && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(property?.city || property?.state) && (
                  <div className="rounded-xl border border-[#c2c6d2] p-4">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                      Property Location
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                      {[property?.city, property?.state]
                        .filter(Boolean)
                        .join(", ")}
                    </div>
                  </div>
                )}

                {user?.email && (
                  <div className="rounded-xl border border-[#c2c6d2] p-4">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                      Account
                    </div>
                    <div className="mt-1 break-all text-sm font-semibold text-[#191c1e]">
                      {user.email}
                    </div>
                  </div>
                )}

                {(user?.first_name || user?.last_name) && (
                  <div className="rounded-xl border border-[#c2c6d2] p-4">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#737782]">
                      Account Holder
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                      {[user?.first_name, user?.last_name]
                        .filter(Boolean)
                        .join(" ")}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Status strip */}
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-xs text-[#424751] shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />

            <span>
              Escrow status:{" "}
              <strong className="text-[#191c1e]">
                {formatEscrowStatus(escrow?.status)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/wallet")}
            className="flex items-center gap-2 font-semibold text-[#00366c]"
          >
            <WalletCards className="h-4 w-4" />
            Funds remain on hold
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-[#c2c6d2] bg-white/95 px-2 py-2 shadow-[0_-4px_15px_rgba(0,0,0,0.06)] backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[#424751]"
        >
          <Network className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Home</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/explore-properties")}
          className="flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[#424751]"
        >
          <CircleHelp className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Explore</span>
        </button>

        <button
          type="button"
          onClick={() =>
            transactionId
              ? navigate(`/escrow-authorization-hold/${transactionId}`)
              : navigate("/escrow-authorization-hold")
          }
          className="flex min-w-14 flex-col items-center gap-1 rounded-full bg-[#ffc641] px-3 py-1 text-[#261a00]"
        >
          <ShieldCheck className="h-5 w-5" />
          <span className="text-[10px] font-bold">Vault</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/wallet")}
          className="flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[#424751]"
        >
          <WalletCards className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Wallet</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[#424751]"
        >
          <Fingerprint className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Profile</span>
        </button>
      </div>

      {/* Floating support action */}
      <button
        type="button"
        onClick={() => navigate("/help")}
        aria-label="Open support"
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-xl transition hover:bg-[#0b4d91] active:scale-95 md:bottom-7 md:right-7"
      >
        <Headphones className="h-5 w-5" />
      </button>

      {/* Manual override modal */}
      {showOverride && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#191c1e]/60 p-5 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ffdad6] text-[#ba1a1a]">
                  <AlertTriangle className="h-5 w-5" />
                </div>

                <div>
                  <h2
                    id="override-title"
                    className="text-lg font-bold text-[#191c1e]"
                  >
                    Manual override restricted
                  </h2>

                  <p className="mt-1 text-sm leading-5 text-[#424751]">
                    This transfer cannot be released from the client interface
                    while required authorization is pending.
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setShowOverride(false)}
                className="rounded-lg p-2 text-[#737782] hover:bg-[#eceef1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#00366c]">
                <ShieldCheck className="h-4 w-4" />
                Executive authorization required
              </div>

              <p className="mt-2 text-xs leading-5 text-[#424751]">
                Physical token authentication and three authorized executive
                approvals are required before an override can be initiated.
              </p>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowOverride(false)}
                className="rounded-xl border border-[#c2c6d2] px-4 py-2.5 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowOverride(false);
                  navigate("/help");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0b4d91]"
              >
                Contact Escrow Support
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
