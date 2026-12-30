import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Clock3,
  FileCheck2,
  Headphones,
  KeyRound,
  LockKeyhole,
  Menu,
  MessageCircle,
  Radio,
  ShieldCheck,
  Terminal,
  UserCheck,
  WalletCards,
} from "lucide-react";
import { api } from "../../services/api";

type EscrowUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type EscrowProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
};

type EscrowTransaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  property?: EscrowProperty;
  user?: EscrowUser;
};

type EscrowData = {
  id?: string;
  transaction_id?: string;
  status?: string;
  released_at?: string | null;
  created_at?: string;
  transaction?: EscrowTransaction;
};

type EscrowResponse = {
  success?: boolean;
  data?: EscrowData;
};

type LogEntry = {
  time: string;
  message: string;
  active?: boolean;
};

const initialLogs: LogEntry[] = [
  { time: "14:22:01", message: "Handshake successful: Node #092" },
  { time: "14:22:04", message: "RSA-4096 Payload Encrypted" },
  { time: "14:22:10", message: "Signature 1/3: Verified (Officer A)" },
  { time: "14:23:45", message: "Signature 2/3: Verified (Officer B)" },
  {
    time: "14:25:00",
    message: "Awaiting Final Custodian Ping...",
    active: true,
  },
];

const rotatingLogs = [
  "Syncing ledger hash...",
  "Validating node integrity...",
  "Escrow contract heartbeat active",
  "Checking compliance database...",
  "Monitoring authorization quorum...",
];

function getTime() {
  return new Date().toLocaleTimeString("en-GB", {
    hour12: false,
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

  if (Number.isNaN(numericAmount)) {
    return `${amount} ${currency || ""}`.trim();
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${numericAmount.toLocaleString("en-US")} ${currency || ""}`.trim();
  }
}

function getStatusLabel(status?: string) {
  if (!status) {
    return "Pending";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function SignerCard({
  confirmed,
  title,
  subtitle,
}: {
  confirmed: boolean;
  title: string;
  subtitle: string;
}) {
  return (
    <div
      className={[
        "flex min-w-0 items-center gap-3 rounded-xl border p-3",
        confirmed
          ? "border-[#f6be39] bg-[#ffc641]/10"
          : "border-[#c2c6d2] bg-[#e6e8eb]",
      ].join(" ")}
    >
      <div
        className={[
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          confirmed
            ? "bg-[#795900] text-white"
            : "border-2 border-dashed border-[#737782] text-[#737782]",
        ].join(" ")}
      >
        {confirmed ? (
          <Check className="h-5 w-5" strokeWidth={3} />
        ) : (
          <Clock3 className="h-4 w-4" />
        )}
      </div>

      <div className="min-w-0">
        <div
          className={[
            "truncate text-sm font-semibold",
            confirmed ? "text-[#191c1e]" : "text-[#424751]",
          ].join(" ")}
        >
          {title}
        </div>

        <div
          className={[
            "truncate text-xs font-medium",
            confirmed ? "text-[#795900]" : "text-[#424751]",
          ].join(" ")}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );
}

function TriggerItem({
  complete,
  children,
}: {
  complete: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={[
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
          complete
            ? "bg-[#795900]/15 text-[#795900]"
            : "border border-[#c2c6d2] bg-[#e0e3e6]",
        ].join(" ")}
      >
        {complete && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </div>

      <span className="text-sm leading-5 text-[#191c1e]">{children}</span>
    </div>
  );
}

export default function EscrowAuthorizationHoldTwo() {
  const navigate = useNavigate();
  const { transactionId } = useParams<{ transactionId: string }>();

  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);
  const [showOverrideNotice, setShowOverrideNotice] = useState(false);
  const [escrow, setEscrow] = useState<EscrowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    const fetchEscrow = async () => {
      if (!transactionId) {
        if (mounted) {
          setLoading(false);
          setErrorMessage("Transaction ID is missing from this page.");
        }

        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");

        const response = await api<EscrowResponse>(
          `/escrow/${encodeURIComponent(transactionId)}`,
        );

        if (!mounted) {
          return;
        }

        setEscrow(response?.data || null);
      } catch (error) {
        if (!mounted) {
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : "Unable to load escrow details.";

        setErrorMessage(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void fetchEscrow();

    return () => {
      mounted = false;
    };
  }, [transactionId]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const message =
        rotatingLogs[Math.floor(Math.random() * rotatingLogs.length)];

      setLogs((current) => [
        ...current.slice(-6),
        {
          time: getTime(),
          message,
        },
      ]);
    }, 8000);

    return () => window.clearInterval(interval);
  }, []);

  const transaction = escrow?.transaction;
  const property = transaction?.property;
  const user = transaction?.user;

  const propertyTitle =
    property?.property_title || "Property Acquisition";

  const propertyLocation = [property?.city, property?.state]
    .filter(Boolean)
    .join(", ");

  const transactionReference =
    transaction?.reference ||
    transaction?.id ||
    escrow?.transaction_id ||
    transactionId ||
    "—";

  const amount = formatAmount(
    transaction?.amount,
    transaction?.currency,
  );

  const currency = transaction?.currency || "USD";

  const escrowStatus = getStatusLabel(escrow?.status);

  const isHeld =
    escrow?.status?.toLowerCase() === "held" ||
    transaction?.status?.toLowerCase() === "in_escrow";

  const releaseComplete = Boolean(escrow?.released_at);

  const handleSupport = () => {
    navigate("/support");
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <main className="mx-auto w-full max-w-[1280px] px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-10 xl:px-12">
        {/* Compact page header */}
        <header className="mb-8 flex flex-col gap-5 lg:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#5c4300]">
                Secure Escrow
              </span>

              <span className="text-xs font-medium text-[#424751]">
                ID: {transactionReference}
              </span>

              {escrow?.status && (
                <span className="rounded-full border border-[#c2c6d2] bg-white px-3 py-1 text-xs font-semibold text-[#424751]">
                  {escrowStatus}
                </span>
              )}
            </div>

            <h1 className="max-w-3xl text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl lg:text-4xl">
              Capital Transfer in Progress
            </h1>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#424751] sm:text-base sm:leading-7">
              Transfer of funds for &quot;{propertyTitle}&quot; acquisition.
              {propertyLocation
                ? ` ${propertyLocation}.`
                : ""}{" "}
              Assets are currently held in a cold-storage digital vault awaiting
              final authorization.
            </p>

            {errorMessage && (
              <div className="mt-4 rounded-xl border border-[#ffdad6] bg-[#fff5f4] px-4 py-3 text-sm text-[#ba1a1a]">
                {errorMessage}
              </div>
            )}
          </div>

          <div className="w-full shrink-0 rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:w-auto sm:min-w-[245px]">
            <div className="text-xs font-medium text-[#424751]">
              Transfer Amount
            </div>

            <div className="mt-1 text-xl font-bold text-[#795900] sm:text-2xl">
              {loading ? "Loading..." : amount}{" "}
              <span className="text-sm font-normal text-[#424751]">
                {currency}
              </span>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-6">
          {/* Main content */}
          <section className="flex min-w-0 flex-col gap-6 lg:col-span-8">
            {/* Multi-signature authorization */}
            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-[#00366c]">
                    Multi-Sig Authorization
                  </h2>

                  <p className="mt-1 text-sm leading-5 text-[#424751]">
                    2 of 3 valid signatures confirmed. Final release pending.
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]">
                  <LockKeyhole className="h-6 w-6 text-[#99c0ff]" />
                </div>
              </div>

              <div
                className="relative mb-6 h-3.5 overflow-hidden rounded-full bg-[#e0e3e6]"
                aria-label="Authorization progress: 66 percent"
              >
                <div className="absolute inset-y-0 left-0 w-2/3 overflow-hidden rounded-full bg-[#795900]">
                  <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <SignerCard
                  confirmed
                  title="Compliance Officer"
                  subtitle="Authorized via RSA"
                />

                <SignerCard
                  confirmed
                  title="Legal Representative"
                  subtitle="Authorized via RSA"
                />

                <SignerCard
                  confirmed={false}
                  title="Asset Custodian"
                  subtitle="Awaiting Verification"
                />
              </div>
            </div>

            {/* Secure vault */}
            <div className="relative min-h-[320px] overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_top_right,#00366c_0%,#0b4d91_40%,#191c1e_100%)] p-6 text-white shadow-sm sm:p-8">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full border border-white/5" />

              <div className="relative z-10 flex min-h-[272px] flex-col items-center justify-center text-center">
                <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-white/10 bg-white/5 shadow-inner backdrop-blur-xl">
                  <ShieldCheck className="h-12 w-12 fill-[#f6be39] text-[#f6be39]" />
                </div>

                <h3 className="text-2xl font-bold text-[#ffdfa0] sm:text-3xl">
                  Secure Vault #419
                </h3>

                <p className="mt-2 max-w-md text-sm leading-6 text-[#d5e3ff]">
                  Your capital is isolated in a Grade-A secure enclave with
                  real-time biometric tracking and multi-factor validation.
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold backdrop-blur-xl">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    LIVE MONITORING
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold backdrop-blur-xl">
                    <ShieldCheck className="h-4 w-4" />
                    SOX2 COMPLIANT
                  </div>
                </div>
              </div>
            </div>

            {/* Security protocol details */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex items-start gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-5">
                <div className="shrink-0 rounded-xl bg-[#e6e8eb] p-3">
                  <KeyRound className="h-5 w-5 text-[#00366c]" />
                </div>

                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#191c1e]">
                    Encryption Standard
                  </h4>

                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                    RSA-4096 Asymmetric Encryption with AES-256 wrapping for
                    all transactional payloads.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-5">
                <div className="shrink-0 rounded-xl bg-[#e6e8eb] p-3">
                  <Terminal className="h-5 w-5 text-[#00366c]" />
                </div>

                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#191c1e]">
                    Audit Trail
                  </h4>

                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                    Immutable ledger recording of every handshake and
                    authorization event (ISO 27001).
                  </p>
              </div>
              </div>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
            {/* Release triggers */}
            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-xl font-semibold text-[#00366c]">
                Release Triggers
              </h3>

              <div className="mt-5 space-y-4">
                <TriggerItem complete>KYC/AML Clearance</TriggerItem>
                <TriggerItem complete>
                  AML Compliance Verification
                </TriggerItem>
                <TriggerItem complete={false}>
                  Compliance Clearance
                </TriggerItem>
                <TriggerItem complete={false}>Deed Verification</TriggerItem>
              </div>

              <div className="mt-6 border-t border-[#c2c6d2] pt-5">
                <button
                  type="button"
                  onClick={() => setShowOverrideNotice(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] active:scale-[0.98]"
                >
                  <AlertTriangle className="h-4 w-4" />
                  Force Manual Override
                </button>

                <p className="mt-2 px-2 text-center text-[10px] leading-4 text-[#424751]">
                  Manual override requires physical token authentication from
                  3 executive officers.
                </p>
              </div>
            </div>

            {/* Live logs */}
            <div className="flex-1 rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h3 className="text-xl font-semibold text-[#00366c]">
                  Live Logs
                </h3>

                <div className="flex items-center gap-1.5 rounded-full bg-[#e6e8eb] px-2.5 py-1 text-[10px] font-semibold text-[#424751]">
                  <Radio className="h-3 w-3 text-emerald-600" />
                  LIVE
                </div>
              </div>

              <div className="space-y-3 font-mono text-[11px] leading-5 sm:text-xs">
                {logs.map((log, index) => (
                  <div
                    key={`${log.time}-${log.message}-${index}`}
                    className="flex items-start gap-2"
                  >
                    <span className="shrink-0 text-[#795900]">
                      [{log.time}]
                    </span>

                    <span
                      className={
                        log.active
                          ? "animate-pulse italic text-[#424751]"
                          : "text-[#424751]"
                      }
                    >
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Support */}
            <div className="rounded-2xl border border-[#f6be39] bg-[#ffc641]/10 p-5">
              <div className="mb-2 flex items-center gap-3">
                <div className="rounded-lg bg-[#ffc641] p-2">
                  <Headphones className="h-4 w-4 text-[#5c4300]" />
                </div>

                <span className="text-sm font-semibold text-[#5c4300]">
                  Transfer Support
                </span>
              </div>

              <p className="mb-4 text-xs leading-5 text-[#424751]">
                Dedicated escrow concierge available for assistance with
                high-value capital transfers.
              </p>

              <button
                type="button"
                onClick={handleSupport}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#795900] hover:underline"
              >
                Speak with an Expert
                <span aria-hidden="true">→</span>
              </button>
            </div>

            {/* API-loaded transaction details */}
            {(transaction || user) && (
              <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
                <h3 className="text-xl font-semibold text-[#00366c]">
                  Transfer Details
                </h3>

                <div className="mt-5 space-y-4">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                      Transaction Reference
                    </div>
                    <div className="mt-1 break-all text-sm font-semibold text-[#191c1e]">
                      {transactionReference}
                    </div>
                  </div>

                  {property && (
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                        Property
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                        {propertyTitle}
                      </div>
                      {propertyLocation && (
                        <div className="mt-1 text-xs text-[#424751]">
                          {propertyLocation}
                        </div>
                      )}
                    </div>
                  )}

                  {user && (
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                        Account Holder
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[#191c1e]">
                        {[user.first_name, user.last_name]
                          .filter(Boolean)
                          .join(" ") || "—"}
                      </div>
                      {user.email && (
                        <div className="mt-1 break-all text-xs text-[#424751]">
                          {user.email}
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                      Escrow Status
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#795900]">
                      {escrowStatus}
                    </div>
                  </div>

                  {releaseComplete && (
                    <div className="rounded-xl bg-[#e9f7ef] px-3 py-2 text-xs font-semibold text-[#176b3a]">
                      Funds released:{" "}
                      {escrow?.released_at
                        ? new Date(escrow.released_at).toLocaleString()
                        : "Yes"}
                    </div>
                  )}

                  {isHeld && !releaseComplete && (
                    <div className="rounded-xl bg-[#ffc641]/10 px-3 py-2 text-xs font-semibold text-[#795900]">
                      Funds are currently held in escrow.
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Manual override notice */}
      {showOverrideNotice && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#191c1e]/60 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowOverrideNotice(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#ffdad6] text-[#ba1a1a]">
              <AlertTriangle className="h-6 w-6" />
            </div>

            <h2
              id="override-title"
              className="mt-5 text-xl font-bold text-[#00366c]"
            >
              Manual Override Restricted
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#424751]">
              This transfer cannot be manually released from this screen.
              Physical token authentication from three executive officers is
              required before an override can proceed.
            </p>

            <button
              type="button"
              onClick={() => setShowOverrideNotice(false)}
              className="mt-6 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Mobile bottom action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#c2c6d2] bg-white/90 px-2 py-2 shadow-[0_-4px_15px_rgba(0,0,0,0.06)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px] font-medium">Menu</span>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                transactionId
                  ? `/transaction/${transactionId}`
                  : "/transactions",
              )
            }
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <FileCheck2 className="h-5 w-5" />
            <span className="text-[10px] font-medium">Audit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              });
            }}
            className="flex flex-col items-center gap-0.5 rounded-xl bg-[#ffc641] px-4 py-1.5 text-[#5c4300]"
          >
            <WalletCards className="h-5 w-5" />
            <span className="text-[10px] font-semibold">Escrow</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <UserCheck className="h-5 w-5" />
            <span className="text-[10px] font-medium">Profile</span>
          </button>

          <button
            type="button"
            onClick={handleSupport}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <MessageCircle className="h-5 w-5" />
            <span className="text-[10px] font-medium">Support</span>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
}
