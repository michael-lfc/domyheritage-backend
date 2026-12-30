import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowDownToLine,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  HelpCircle,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import api from "../../services/api";

type EscrowStatus =
  | "held"
  | "releasing"
  | "released"
  | "disputed"
  | "refunding"
  | "refunded"
  | "payout_failed"
  | string;

interface EscrowProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: string[];
  image?: string;
  property_image?: string;
}

interface EscrowBuyer {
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
  created_at?: string;
  property?: EscrowProperty | null;
  user?: EscrowBuyer | null;
}

interface EscrowRecord {
  id: string;
  transaction_id: string;
  status: EscrowStatus;
  released_at?: string | null;
  created_at?: string;
  transaction?: EscrowTransaction | null;
}

interface VaultDocument {
  id: string;
  title?: string;
  name?: string;
  file_name?: string;
  document_type?: string;
  type?: string;
  status?: string;
  created_at?: string;
  description?: string;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrap<T>(response: unknown): T {
  let current: unknown = response;

  for (let index = 0; index < 3; index += 1) {
    if (isRecord(current) && "data" in current) {
      current = current.data;
    } else {
      break;
    }
  }

  return current as T;
}

function getErrorMessage(error: unknown): string {
  if (isRecord(error)) {
    if (typeof error.message === "string") return error.message;
    if (typeof error.error === "string") return error.error;
  }

  return "Something went wrong. Please try again.";
}

function formatMoney(
  amount: string | number | undefined,
  currency = "NGN",
): string {
  if (amount === undefined || amount === null || amount === "") {
    return "Amount unavailable";
  }

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) return "Amount unavailable";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency || "NGN"} ${numericAmount.toLocaleString()}`;
  }
}

function formatDate(value?: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusPresentation(status: EscrowStatus): {
  label: string;
  description: string;
  className: string;
} {
  switch (status) {
    case "held":
      return {
        label: "Funds secured",
        description: "The escrow service reports that the funds are being held.",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      };
    case "releasing":
      return {
        label: "Release in progress",
        description: "The backend reports that the payout is being processed.",
        className: "bg-blue-50 text-blue-700 ring-blue-200",
      };
    case "released":
      return {
        label: "Funds released",
        description: "The backend reports that the escrow has been released.",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      };
    case "disputed":
      return {
        label: "Disputed",
        description: "This escrow is disputed. Contact support for assistance.",
        className: "bg-amber-50 text-amber-800 ring-amber-200",
      };
    case "refunding":
      return {
        label: "Refund in progress",
        description: "The backend reports that a refund is being processed.",
        className: "bg-blue-50 text-blue-700 ring-blue-200",
      };
    case "refunded":
      return {
        label: "Refunded",
        description: "The backend reports that the funds have been refunded.",
        className: "bg-slate-100 text-slate-700 ring-slate-200",
      };
    case "payout_failed":
      return {
        label: "Payout failed",
        description: "The payout needs reconciliation. Contact support for assistance.",
        className: "bg-red-50 text-red-700 ring-red-200",
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        description: "The current status was returned by the backend.",
        className: "bg-slate-100 text-slate-700 ring-slate-200",
      };
  }
}

function readDocumentList(value: unknown): VaultDocument[] {
  const result = unwrap<unknown>(value);
  let items: unknown = result;

  if (isRecord(items)) {
    items = items.documents ?? items.items ?? items.results;
  }

  if (!Array.isArray(items)) return [];

  return items.filter(
    (item): item is VaultDocument =>
      isRecord(item) && typeof item.id === "string",
  );
}

export default function EscrowPaymentTracking() {
  const { transactionId: routeTransactionId } = useParams<{
    transactionId: string;
  }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const navigationState = isRecord(location.state) ? location.state : {};

  const transactionId = (
    routeTransactionId ||
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    (typeof navigationState.transactionId === "string"
      ? navigationState.transactionId
      : "")
  ).trim();

  const [escrow, setEscrow] = useState<EscrowRecord | null>(null);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState("");
  const [documentError, setDocumentError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [downloadingDocumentId, setDownloadingDocumentId] = useState("");

  const loadEscrow = useCallback(
    async (isRefresh = false) => {
      if (!transactionId) {
        setEscrow(null);
        setError(
          "A transaction UUID is required. Open this page with a transaction ID returned by the backend.",
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const response = await api(
          `/escrow/${encodeURIComponent(transactionId)}`,
        );

        const record = unwrap<EscrowRecord>(response);

        if (
          !record ||
          typeof record !== "object" ||
          typeof record.id !== "string" ||
          typeof record.transaction_id !== "string"
        ) {
          throw new Error("The server returned an invalid escrow response.");
        }

        setEscrow(record);

        const propertyId = record.transaction?.property?.id;

        if (propertyId) {
          setDocumentError("");

          try {
            const documentResponse = await api(
              `/document-vault/property/${encodeURIComponent(propertyId)}`,
            );

            setDocuments(readDocumentList(documentResponse));
          } catch (documentFetchError) {
            setDocuments([]);
            setDocumentError(getErrorMessage(documentFetchError));
          }
        } else {
          setDocuments([]);
          setDocumentError("");
        }
      } catch (fetchError) {
        setEscrow(null);
        setDocuments([]);
        setError(getErrorMessage(fetchError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [transactionId],
  );

  useEffect(() => {
    void loadEscrow();
  }, [loadEscrow]);

  const status = useMemo(
    () => statusPresentation(escrow?.status || "unknown"),
    [escrow?.status],
  );

  const transaction = escrow?.transaction;
  const property = transaction?.property;
  const buyer = transaction?.user;
  const isHeld = escrow?.status === "held";

  const propertyLocation = [property?.city, property?.state]
    .filter(Boolean)
    .join(", ");

  const buyerName = [buyer?.first_name, buyer?.last_name]
    .filter(Boolean)
    .join(" ");

  const handleRelease = async () => {
    if (!escrow || !isHeld || releasing) return;

    const confirmed = window.confirm(
      "Confirm that you have received the property or fulfilled the transaction requirements. This requests a real payout to the seller through the backend.",
    );

    if (!confirmed) return;

    setReleasing(true);
    setActionMessage("");
    setActionError("");

    try {
      const response = await api(
        `/escrow/release/${encodeURIComponent(escrow.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Buyer confirmed property receipt",
          }),
        },
      );

      const result = unwrap<{
        message?: string;
        payout_reference?: string;
      }>(response);

      const message =
        result?.message ||
        "The release request was accepted by the backend.";

      setActionMessage(
        result?.payout_reference
          ? `${message} Payout reference: ${result.payout_reference}`
          : message,
      );

      await loadEscrow(true);
    } catch (releaseError) {
      setActionError(getErrorMessage(releaseError));
      await loadEscrow(true);
    } finally {
      setReleasing(false);
    }
  };

  const handleDocumentDownload = async (document: VaultDocument) => {
    if (downloadingDocumentId) return;

    setDownloadingDocumentId(document.id);
    setDocumentError("");

    try {
      const response = await api(
        `/document-vault/${encodeURIComponent(document.id)}/download`,
      );

      const result = unwrap<unknown>(response);

      let downloadUrl = "";

      if (typeof result === "string") {
        downloadUrl = result;
      } else if (isRecord(result)) {
        const candidates = [
          result.url,
          result.download_url,
          result.downloadUrl,
          result.signed_url,
          result.signedUrl,
        ];

        downloadUrl =
          candidates.find(
            (candidate): candidate is string =>
              typeof candidate === "string" && candidate.trim().length > 0,
          ) || "";
      }

      if (!downloadUrl) {
        throw new Error(
          "The document service did not return a downloadable URL.",
        );
      }

      const target = new URL(downloadUrl, window.location.origin);

      if (target.protocol !== "https:" && target.protocol !== "http:") {
        throw new Error("The server returned an invalid document URL.");
      }

      window.open(target.toString(), "_blank", "noopener,noreferrer");
    } catch (downloadError) {
      setDocumentError(getErrorMessage(downloadError));
    } finally {
      setDownloadingDocumentId("");
    }
  };

  const documentTitle = (document: VaultDocument) =>
    document.title ||
    document.name ||
    document.file_name ||
    document.document_type ||
    document.type ||
    "Property document";

  const progressSteps = [
    {
      title: "Transaction created",
      description: "The transaction was recorded.",
      complete: Boolean(escrow?.created_at),
    },
    {
      title: "Funds held",
      description: "Escrow status confirms funds are held.",
      complete: Boolean(
        escrow &&
          [
            "held",
            "releasing",
            "released",
            "disputed",
            "refunding",
            "refunded",
            "payout_failed",
          ].includes(escrow.status),
      ),
    },
    {
      title: "Buyer confirms receipt",
      description: "Confirm receipt after you are satisfied with the transaction.",
      complete: escrow?.status === "released",
    },
    {
      title: "Funds released",
      description: "Release is confirmed by the backend.",
      complete: escrow?.status === "released",
    },
  ];

  return (
    <main className="min-h-screen bg-[#f7f9fc] pb-12 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
          >
            <ArrowLeft size={18} />
            Back to dashboard
          </Link>

          <div className="flex items-center gap-2 text-sm font-semibold text-[#00366c]">
            <ShieldCheck size={21} />
            Escrow tracking
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#0b4d91]">
              Transaction protection
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Escrow payment tracking
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Track your transaction using information returned by the
              DomyHeritage backend.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadEscrow(true)}
            disabled={loading || refreshing || !transactionId}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh status
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 shrink-0" size={19} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Unable to load escrow details</p>
              <p className="mt-1 break-words">{error}</p>
              {transactionId && (
                <button
                  type="button"
                  onClick={() => void loadEscrow(true)}
                  className="mt-3 font-semibold underline underline-offset-4"
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <LoaderCircle size={34} className="animate-spin text-[#0b4d91]" />
            <p className="mt-4 font-semibold">Loading transaction details</p>
            <p className="mt-1 text-sm text-slate-500">
              Retrieving the current escrow status.
            </p>
          </div>
        ) : !escrow ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <LockKeyhole className="mx-auto text-slate-400" size={42} />
            <h2 className="mt-4 text-xl font-bold">
              Transaction details unavailable
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              Open this page with a valid transaction UUID returned by the
              backend, using the transactionId query parameter.
            </p>
            <Link
              to="/dashboard"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              <ArrowLeft size={17} />
              Return to dashboard
            </Link>
          </div>
        ) : (
          <>
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-5 bg-[#00366c] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-white/10 p-3">
                    <LockKeyhole size={25} />
                  </div>
                  <div>
                    <p className="text-sm text-blue-100">
                      Current escrow status
                    </p>
                    <h2 className="mt-1 text-2xl font-bold capitalize sm:text-3xl">
                      {status.label}
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                      {status.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-bold capitalize ring-1 ${
                    escrow.status === "held" || escrow.status === "released"
                      ? "bg-white text-[#00366c] ring-white"
                      : "bg-white/10 text-white ring-white/30"
                  }`}
                >
                  {escrow.status === "held" || escrow.status === "released" ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <Clock3 size={15} />
                  )}
                  {escrow.status.replaceAll("_", " ")}
                </span>
              </div>

              <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Transaction amount
                  </p>
                  <p className="mt-2 break-words text-xl font-bold text-[#00366c] sm:text-2xl">
                    {formatMoney(transaction?.amount, transaction?.currency)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Amount reported by the backend
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Transaction reference
                  </p>
                  <p className="mt-2 break-all text-sm font-bold">
                    {transaction?.reference ||
                      transaction?.id ||
                      escrow.transaction_id}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    Escrow ID: {escrow.id}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Created
                  </p>
                  <p className="mt-2 flex items-start gap-2 text-sm font-semibold">
                    <CalendarDays
                      size={17}
                      className="mt-0.5 shrink-0 text-[#0b4d91]"
                    />
                    {formatDate(escrow.created_at)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Release date
                  </p>
                  <p className="mt-2 flex items-start gap-2 text-sm font-semibold">
                    <Clock3
                      size={17}
                      className="mt-0.5 shrink-0 text-[#0b4d91]"
                    />
                    {escrow.released_at
                      ? formatDate(escrow.released_at)
                      : "Not released"}
                  </p>
                </div>
              </div>
            </section>

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
              <div className="space-y-6">
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold sm:text-xl">
                        Transaction progress
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Based on the escrow record returned by the server.
                      </p>
                    </div>
                    <ShieldCheck
                      size={24}
                      className="shrink-0 text-[#0b4d91]"
                    />
                  </div>

                  <div className="mt-7 space-y-0">
                    {progressSteps.map((step, index) => (
                      <div
                        key={step.title}
                        className="relative flex gap-4 pb-7 last:pb-0"
                      >
                        {index < progressSteps.length - 1 && (
                          <div
                            className={`absolute left-[15px] top-8 h-[calc(100%-16px)] w-0.5 ${
                              step.complete ? "bg-emerald-300" : "bg-slate-200"
                            }`}
                          />
                        )}

                        <div
                          className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
                            step.complete
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {step.complete ? (
                            <CheckCircle2 size={19} />
                          ) : (
                            <span className="text-xs font-bold">
                              {index + 1}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 pt-1">
                          <h3 className="text-sm font-bold">{step.title}</h3>
                          <p className="mt-1 text-sm leading-6 text-slate-500">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-7 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle
                        size={19}
                        className="mt-0.5 shrink-0 text-[#0b4d91]"
                      />
                      <p className="text-sm leading-6 text-slate-700">
                        The supplied API contract does not expose separate
                        inspection approval or detailed activity-history
                        endpoints. Those actions are not simulated here.
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-50 p-2.5 text-[#0b4d91]">
                      <FileText size={21} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Property documents</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Documents available through the property document vault.
                      </p>
                    </div>
                  </div>

                  {documentError && (
                    <div
                      role="alert"
                      className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
                    >
                      {documentError}
                    </div>
                  )}

                  {!property?.id ? (
                    <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      No property ID was returned with this transaction.
                    </p>
                  ) : documents.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      No property documents are currently available to display.
                    </p>
                  ) : (
                    <div className="mt-5 divide-y divide-slate-100">
                      {documents.map((document) => (
                        <div
                          key={document.id}
                          className="flex items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                              <FileText size={19} />
                            </div>
                            <div className="min-w-0">
                              <p className="break-words text-sm font-semibold">
                                {documentTitle(document)}
                              </p>
                              {document.status && (
                                <p className="mt-1 text-xs capitalize text-slate-500">
                                  Status: {document.status.replaceAll("_", " ")}
                                </p>
                              )}
                              {document.created_at && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDate(document.created_at)}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleDocumentDownload(document)}
                            disabled={Boolean(downloadingDocumentId)}
                            aria-label={`Download ${documentTitle(document)}`}
                            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:opacity-50 sm:text-sm"
                          >
                            {downloadingDocumentId === document.id ? (
                              <LoaderCircle size={16} className="animate-spin" />
                            ) : (
                              <ArrowDownToLine size={16} />
                            )}
                            <span className="hidden sm:inline">
                              Open document
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside className="space-y-6">
                <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 p-5 sm:p-6">
                    <h2 className="text-lg font-bold">Property details</h2>
                  </div>

                  {property?.image ||
                  property?.property_image ||
                  property?.images?.[0] ? (
                    <img
                      src={
                        property.image ||
                        property.property_image ||
                        property.images?.[0]
                      }
                      alt={property.property_title || "Property"}
                      className="h-48 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center bg-gradient-to-br from-blue-50 to-slate-100">
                      <Building2 size={46} className="text-[#0b4d91]/50" />
                    </div>
                  )}

                  <div className="p-5 sm:p-6">
                    <h3 className="text-lg font-bold">
                      {property?.property_title ||
                        "Property details unavailable"}
                    </h3>

                    {propertyLocation && (
                      <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
                        <MapPin
                          size={17}
                          className="mt-0.5 shrink-0 text-[#0b4d91]"
                        />
                        {propertyLocation}
                      </p>
                    )}

                    {property?.price !== undefined && (
                      <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Listed property price
                        </p>
                        <p className="mt-1 text-lg font-bold text-[#00366c]">
                          {formatMoney(property.price, transaction?.currency)}
                        </p>
                      </div>
                    )}

                    {property?.id && (
                      <p className="mt-4 break-all text-xs text-slate-400">
                        Property ID: {property.id}
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-50 p-2.5 text-[#0b4d91]">
                      <Wallet size={20} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Transaction parties</h2>
                      <p className="text-sm text-slate-500">
                        Information returned by the backend.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Buyer
                    </p>
                    <p className="mt-1 break-words text-sm font-bold">
                      {buyerName || "Buyer details unavailable"}
                    </p>
                    {buyer?.email && (
                      <a
                        href={`mailto:${buyer.email}`}
                        className="mt-1 block break-all text-sm text-[#0b4d91] hover:underline"
                      >
                        {buyer.email}
                      </a>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Seller / payout recipient
                    </p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Seller identity details are not included in the supplied
                      escrow response.
                    </p>
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                      <HelpCircle size={20} />
                    </div>
                    <h2 className="text-lg font-bold">Need assistance?</h2>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    If the escrow is disputed, a payout has failed, or the
                    displayed status looks incorrect, contact support and
                    include your transaction reference.
                  </p>

                  {buyer?.email && (
                    <a
                      href={`mailto:${buyer.email}?subject=${encodeURIComponent(
                        `Escrow support: ${transaction?.reference || escrow.transaction_id}`,
                      )}&body=${encodeURIComponent(
                        `Please assist with escrow ${escrow.id}, transaction ${transaction?.reference || escrow.transaction_id}, status ${escrow.status}.`,
                      )}`}
                      className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
                    >
                      Contact buyer by email
                      <ExternalLink size={15} />
                    </a>
                  )}

                  <p className="mt-3 break-all text-xs text-slate-500">
                    Reference: {transaction?.reference || escrow.transaction_id}
                  </p>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h2 className="text-lg font-bold">Escrow action</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Releasing escrow requests a real payout to the seller. Only
                    confirm after you have received the property or fulfilled
                    the transaction requirements.
                  </p>

                  {actionMessage && (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-800"
                    >
                      {actionMessage}
                    </div>
                  )}

                  {actionError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800"
                    >
                      {actionError}
                    </div>
                  )}

                  {isHeld ? (
                    <button
                      type="button"
                      onClick={() => void handleRelease()}
                      disabled={releasing}
                      className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {releasing ? (
                        <LoaderCircle size={18} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={18} />
                      )}
                      {releasing
                        ? "Processing release..."
                        : "Confirm receipt & release funds"}
                    </button>
                  ) : (
                    <div
                      className={`mt-5 rounded-xl p-4 text-sm leading-6 ${
                        escrow.status === "released" ||
                        escrow.status === "refunded"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-slate-50 text-slate-700"
                      }`}
                    >
                      {escrow.status === "released" ||
                      escrow.status === "refunded"
                        ? "This escrow is in a final released or refunded state."
                        : escrow.status === "disputed"
                          ? "This escrow is disputed. Contact support for assistance."
                          : escrow.status === "payout_failed"
                            ? "The payout failed. The backend indicates reconciliation is required."
                            : escrow.status === "releasing" ||
                                escrow.status === "refunding"
                              ? "The backend reports an in-progress payout or refund. Refresh to check the latest status."
                              : "Fund release is unavailable for the current escrow status."}
                    </div>
                  )}

                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    The backend validates permissions and escrow state. A
                    successful request alone does not confirm that funds have
                    been transferred; the refreshed server status is
                    authoritative.
                  </p>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
