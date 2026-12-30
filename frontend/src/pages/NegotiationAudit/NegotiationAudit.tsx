import {
  AlertTriangle,
  ChevronLeft,
  FileText,
  Gavel,
  Handshake,
  Loader2,
  MessageSquare,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";

type NegotiationMessage = {
  id: string;
  body?: string;
  message?: string;
  sender_id?: string;
  sender?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    role?: string;
  };
  created_at?: string;
};

type NegotiationOffer = {
  id: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  message?: string;
  decision?: string;
  sender_id?: string;
  sender?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    role?: string;
  };
  created_at?: string;
  updated_at?: string;
};

type NegotiationRecord = {
  id: string;
  property_id: string;
  tenant_id?: string;
  landlord_id?: string;
  status?: string;
  agreed_amount?: number | string | null;
  currency?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    title?: string;
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    price?: number | string;
    currency?: string;
  };
  tenant?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
  };
  landlord?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
  };
  messages?: NegotiationMessage[];
  offers?: NegotiationOffer[];
};

type TimelineEvent = {
  id: string;
  title: string;
  actor: string;
  timestamp?: string;
  description?: string;
  icon: typeof MessageSquare;
  tone: "blue" | "gold" | "slate" | "green";
  details?: {
    label: string;
    value: string;
  }[];
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatAmount = (
  amount?: string | number | null,
  currency?: string,
) => {
  if (amount === null || amount === undefined || amount === "") {
    return "Not specified";
  }

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    return `${currency || ""} ${amount}`.trim();
  }

  try {
    return new Intl.NumberFormat(undefined, {
      style: currency ? "currency" : "decimal",
      currency: currency || undefined,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency || ""} ${numericAmount}`.trim();
  }
};

const fullName = (
  person?: {
    first_name?: string;
    last_name?: string;
  } | null,
) => {
  if (!person) return "Not available";

  return [person.first_name, person.last_name]
    .filter(Boolean)
    .join(" ") || "Not available";
};

const getActor = (
  sender: NegotiationMessage["sender"] | NegotiationOffer["sender"],
  senderId: string | undefined,
  negotiation: NegotiationRecord,
) => {
  if (sender) {
    return fullName(sender);
  }

  if (senderId && senderId === negotiation.tenant_id) {
    return fullName(negotiation.tenant);
  }

  if (senderId && senderId === negotiation.landlord_id) {
    return fullName(negotiation.landlord);
  }

  return "Negotiation participant";
};

const toneClasses = {
  blue: {
    icon: "border-[#00366c] text-[#00366c]",
    card: "border-[#c2c6d2]",
  },
  gold: {
    icon: "border-[#d99f00] text-[#a66f00]",
    card: "border-[#d99f00]/50",
  },
  slate: {
    icon: "border-[#737782] text-[#424751]",
    card: "border-[#c2c6d2]",
  },
  green: {
    icon: "border-[#15803d] text-[#15803d]",
    card: "border-green-200",
  },
};

function AuditEventCard({ event }: { event: TimelineEvent }) {
  const Icon = event.icon;
  const tone = toneClasses[event.tone];

  return (
    <div className="relative flex gap-3 sm:gap-5">
      <div className="relative z-10 flex w-12 shrink-0 justify-center">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 bg-white shadow-sm ${tone.icon}`}
        >
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
      </div>

      <article
        className={`min-w-0 flex-1 rounded-xl border bg-white p-4 shadow-[0_8px_24px_rgba(11,77,145,0.035)] sm:p-6 ${tone.card}`}
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#191c1e]">
              {event.title}
            </h2>

            <span className="rounded-full bg-[#e6e8eb] px-2.5 py-1 text-[11px] font-medium text-[#424751]">
              {event.actor}
            </span>
          </div>

          <time className="shrink-0 text-xs font-medium text-[#737782]">
            {formatDate(event.timestamp)}
          </time>
        </div>

        {event.description && (
          <p className="mb-4 whitespace-pre-wrap text-sm leading-6 text-[#424751]">
            {event.description}
          </p>
        )}

        {event.details && event.details.length > 0 && (
          <div className="grid gap-3 rounded-lg border border-[#c2c6d2]/60 bg-[#f2f4f7] p-4 sm:grid-cols-2">
            {event.details.map((detail) => (
              <div key={detail.label}>
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737782]">
                  {detail.label}
                </span>

                <span className="block break-words text-sm font-semibold text-[#191c1e]">
                  {detail.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

export default function NegotiationAudit() {
  const [searchParams, setSearchParams] = useSearchParams();

  const propertyId = searchParams.get("propertyId") || "";
  const negotiationId = searchParams.get("negotiationId") || "";

  const [negotiation, setNegotiation] =
    useState<NegotiationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [negotiations, setNegotiations] = useState<NegotiationRecord[]>([]);
  const [negotiationsLoading, setNegotiationsLoading] = useState(true);
  const [negotiationsError, setNegotiationsError] = useState<string | null>(null);
  const [negotiationSearch, setNegotiationSearch] = useState("");

  useEffect(() => {
    let active = true;

    const loadNegotiation = async () => {
      if (!negotiationId) {
        setNegotiation(null);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await api<{
          success: boolean;
          data: NegotiationRecord;
        }>(
          `/booking/negotiations/${encodeURIComponent(negotiationId)}`,
        );

        const record = response?.data;

        if (!record?.id) {
          throw new Error("The negotiation record could not be found.");
        }

        if (
          propertyId &&
          record.property_id !== propertyId
        ) {
          throw new Error(
            "The negotiation does not belong to the selected property.",
          );
        }

        if (active) {
          setNegotiation(record);
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the negotiation record.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadNegotiation();

    return () => {
      active = false;
    };
  }, [negotiationId, propertyId]);

  useEffect(() => {
    if (negotiationId) return;

    let active = true;

    const loadNegotiations = async () => {
      setNegotiationsLoading(true);
      setNegotiationsError(null);

      try {
        const response = await api<{
          success: boolean;
          data:
            | NegotiationRecord[]
            | {
                data?: NegotiationRecord[];
                items?: NegotiationRecord[];
                negotiations?: NegotiationRecord[];
                results?: NegotiationRecord[];
              };
        }>("/booking/my-negotiations");

        const payload = response?.data;

        const records = Array.isArray(payload)
          ? payload
          : payload?.data ||
            payload?.items ||
            payload?.negotiations ||
            payload?.results ||
            [];

        if (active) {
          setNegotiations(
            records.filter(
              (item): item is NegotiationRecord =>
                Boolean(item && item.id),
            ),
          );
        }
      } catch (requestError) {
        if (active) {
          setNegotiationsError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load your negotiations. Please try again.",
          );
        }
      } finally {
        if (active) setNegotiationsLoading(false);
      }
    };

    void loadNegotiations();

    return () => {
      active = false;
    };
  }, [negotiationId]);

  const filteredNegotiations = negotiations.filter((item) => {
    const search = negotiationSearch.trim().toLowerCase();

    if (!search) return true;

    const searchableValues = [
      item.id,
      item.property_id,
      item.status,
      item.property?.title,
      item.property?.name,
      item.property?.address,
      item.property?.city,
      item.property?.state,
      item.property?.country,
      fullName(item.tenant),
      item.tenant?.email,
      fullName(item.landlord),
      item.landlord?.email,
    ];

    return searchableValues.some((value) =>
      String(value || "").toLowerCase().includes(search),
    );
  });

  const openNegotiation = (item: NegotiationRecord) => {
    const nextParams = new URLSearchParams(searchParams);

    nextParams.set("negotiationId", item.id);

    if (item.property_id) {
      nextParams.set("propertyId", item.property_id);
    } else {
      nextParams.delete("propertyId");
    }

    setSearchParams(nextParams);
  };

  const timeline: TimelineEvent[] = negotiation
    ? [
        ...(negotiation.messages || []).map((message) => ({
          id: `message-${message.id}`,
          title: "Negotiation Message",
          actor: getActor(
            message.sender,
            message.sender_id,
            negotiation,
          ),
          timestamp: message.created_at,
          description: message.body || message.message || "Message content unavailable.",
          icon: MessageSquare,
          tone: "blue" as const,
        })),
        ...(negotiation.offers || []).map((offer) => ({
          id: `offer-${offer.id}`,
          title: "Negotiation Offer",
          actor: getActor(
            offer.sender,
            offer.sender_id,
            negotiation,
          ),
          timestamp: offer.created_at,
          description: offer.message || undefined,
          icon: Handshake,
          tone:
            String(offer.status || offer.decision).toLowerCase() === "accepted"
              ? ("green" as const)
              : ("gold" as const),
          details: [
            {
              label: "Offer Amount",
              value: formatAmount(
                offer.amount,
                offer.currency || negotiation.currency,
              ),
            },
            {
              label: "Offer Status",
              value: offer.status || offer.decision || "Not specified",
            },
          ],
        })),
      ].sort((a, b) => {
        const first = a.timestamp
          ? new Date(a.timestamp).getTime()
          : 0;
        const second = b.timestamp
          ? new Date(b.timestamp).getTime()
          : 0;

        return first - second;
      })
    : [];

  const propertyName =
    negotiation?.property?.title ||
    negotiation?.property?.name ||
    "Property negotiation";

  const propertyAddress = [
    negotiation?.property?.address,
    negotiation?.property?.city,
    negotiation?.property?.state,
    negotiation?.property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  if (!negotiationId) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
        <header className="sticky top-0 z-40 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center gap-3 px-5 md:px-8 lg:px-12">
            <Link
              to="/negotiation-dispute-resolution"
              aria-label="Back to negotiation dispute resolution"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#424751] transition-colors hover:bg-[#eceef1] hover:text-[#00366c]"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>

            <div>
              <div className="text-base font-bold text-[#00366c]">
                DomyHeritage Negotiations
              </div>
              <div className="text-[11px] font-medium text-[#737782]">
                Negotiation activity records
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-5 py-8 md:px-8 md:py-10 lg:px-12">
          <section>
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#00366c]" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                Negotiation Activity
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl">
              Negotiation Audit Trail
            </h1>

            <p className="mt-2 text-sm text-[#424751]">
              Select a negotiation to view its messages, offers, participants
              and activity history.
            </p>
          </section>

          <section className="rounded-xl border border-[#c2c6d2] bg-white p-4 sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-[#00366c]">
                Select a negotiation
              </h2>
              <p className="mt-1 text-sm text-[#737782]">
                Search by negotiation ID, property, status, tenant or landlord.
              </p>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#737782]" />
              <input
                type="search"
                value={negotiationSearch}
                onChange={(event) => setNegotiationSearch(event.target.value)}
                placeholder="Search negotiations..."
                aria-label="Search negotiations"
                className="h-12 w-full rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] pl-12 pr-4 text-sm text-[#191c1e] outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
              />
            </div>
          </section>

          {negotiationsLoading ? (
            <section className="flex min-h-48 items-center justify-center rounded-xl border border-[#c2c6d2] bg-white">
              <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading your negotiations...
              </div>
            </section>
          ) : negotiationsError ? (
            <section className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="font-semibold">
                  Unable to load negotiations
                </h2>
                <p className="mt-1">{negotiationsError}</p>
              </div>
            </section>
          ) : filteredNegotiations.length === 0 ? (
            <section className="rounded-xl border border-[#c2c6d2] bg-white px-5 py-12 text-center">
              <Handshake className="mx-auto h-9 w-9 text-[#737782]" />
              <h2 className="mt-3 font-semibold text-[#00366c]">
                {negotiations.length === 0
                  ? "No negotiations found"
                  : "No matching negotiations"}
              </h2>
              <p className="mt-2 text-sm text-[#737782]">
                {negotiations.length === 0
                  ? "There are no negotiations available in your account yet."
                  : "Try another search term or negotiation ID."}
              </p>
            </section>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#424751]">
                  Available negotiations
                </h2>
                <span className="rounded-full bg-[#e8eef5] px-3 py-1 text-xs font-semibold text-[#00366c]">
                  {filteredNegotiations.length} found
                </span>
              </div>

              <section className="grid gap-4 md:grid-cols-2">
                {filteredNegotiations.map((item) => {
                  const title =
                    item.property?.title ||
                    item.property?.name ||
                    "Property negotiation";

                  const address = [
                    item.property?.address,
                    item.property?.city,
                    item.property?.state,
                    item.property?.country,
                  ]
                    .filter(Boolean)
                    .join(", ");

                  return (
                    <article
                      key={item.id}
                      className="flex min-w-0 flex-col rounded-xl border border-[#c2c6d2] bg-white p-5 transition hover:border-[#00366c]/50 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e8eef5] text-[#00366c]">
                            <Handshake className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="break-words font-semibold text-[#00366c]">
                              {title}
                            </h3>
                            {address && (
                              <p className="mt-1 break-words text-xs text-[#737782]">
                                {address}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#424751]">
                          {(item.status || "Unknown").replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-[#eceef1] pt-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                            Negotiation ID
                          </p>
                          <p className="mt-1 break-all font-mono text-xs text-[#424751]">
                            {item.id}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                              Tenant
                            </p>
                            <p className="mt-1 break-words text-sm font-medium text-[#191c1e]">
                              {fullName(item.tenant)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                              Landlord
                            </p>
                            <p className="mt-1 break-words text-sm font-medium text-[#191c1e]">
                              {fullName(item.landlord)}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-[#737782]">
                          Updated: {formatDate(item.updated_at || item.created_at)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openNegotiation(item)}
                        className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                      >
                        <FileText className="h-4 w-4" />
                        View audit trail
                      </button>
                    </article>
                  );
                })}
              </section>
            </>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-40 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-5 md:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/negotiation-dispute-resolution"
              aria-label="Back to negotiation dispute resolution"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#424751] transition-colors hover:bg-[#eceef1] hover:text-[#00366c]"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>

            <div className="min-w-0">
              <div className="truncate text-base font-bold text-[#00366c]">
                DomyHeritage Negotiations
              </div>

              <div className="hidden text-[11px] font-medium text-[#737782] sm:block">
                Negotiation activity record
              </div>
            </div>
          </div>

          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#e6e8eb] text-[#00366c]">
            <UserRound className="h-4 w-4" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-8 pb-28 md:px-8 md:py-10 md:pb-12 lg:px-12">
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#00366c]" />

              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                Negotiation Activity
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl">
              Negotiation Audit Trail
            </h1>

            <p className="mt-2 text-sm text-[#424751]">
              {propertyName}
            </p>

            {propertyAddress && (
              <p className="mt-1 text-sm text-[#737782]">
                {propertyAddress}
              </p>
            )}
          </div>

          {negotiation && (
            <span className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#c2c6d2] bg-white px-3 py-2 text-xs font-semibold capitalize text-[#00366c]">
              <span className="h-2 w-2 rounded-full bg-[#0b4d91]" />
              {negotiation.status || "Status unavailable"}
            </span>
          )}
        </section>

        <section className="flex items-start gap-3 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 sm:p-5">
          <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

          <div>
            <h2 className="text-sm font-semibold text-[#191c1e]">
              Live Negotiation History
            </h2>

            <p className="mt-1 text-sm leading-6 text-[#424751]">
              This page displays negotiation messages, offers and status
              information returned by the DomyHeritage API. It is an activity
              view and does not represent an independently certified,
              cryptographically verified or immutable ledger.
            </p>
          </div>
        </section>

        {loading ? (
          <section className="flex min-h-64 items-center justify-center rounded-xl border border-[#c2c6d2] bg-white">
            <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading negotiation history...
            </div>
          </section>
        ) : error ? (
          <section className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="font-semibold">
                Unable to load negotiation history
              </h2>
              <p className="mt-1">{error}</p>
            </div>
          </section>
        ) : negotiation ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Negotiation ID",
                  value: negotiation.id,
                },
                {
                  label: "Negotiation Status",
                  value: negotiation.status || "Not specified",
                },
                {
                  label: "Agreed Amount",
                  value: formatAmount(
                    negotiation.agreed_amount,
                    negotiation.currency,
                  ),
                },
                {
                  label: "Created",
                  value: formatDate(negotiation.created_at),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-xl border border-[#c2c6d2] bg-white p-4"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737782]">
                    {item.label}
                  </p>

                  <p className="mt-2 break-words text-sm font-semibold text-[#00366c]">
                    {item.value}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-xl border border-[#c2c6d2] bg-white p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-[#191c1e]">
                Negotiation Participants
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-lg border border-[#c2c6d2]/60 bg-[#f7f9fc] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                    Tenant
                  </p>

                  <p className="mt-2 font-semibold text-[#00366c]">
                    {fullName(negotiation.tenant)}
                  </p>

                  {negotiation.tenant?.email && (
                    <p className="mt-1 break-all text-xs text-[#737782]">
                      {negotiation.tenant.email}
                    </p>
                  )}

                  {negotiation.tenant_id && (
                    <p className="mt-2 break-all font-mono text-[10px] text-[#737782]">
                      {negotiation.tenant_id}
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-[#c2c6d2]/60 bg-[#f7f9fc] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                    Landlord
                  </p>

                  <p className="mt-2 font-semibold text-[#00366c]">
                    {fullName(negotiation.landlord)}
                  </p>

                  {negotiation.landlord?.email && (
                    <p className="mt-1 break-all text-xs text-[#737782]">
                      {negotiation.landlord.email}
                    </p>
                  )}

                  {negotiation.landlord_id && (
                    <p className="mt-2 break-all font-mono text-[10px] text-[#737782]">
                      {negotiation.landlord_id}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section
              aria-label="Negotiation activity"
              className="rounded-xl border border-[#c2c6d2] bg-white p-3 shadow-sm sm:p-5 md:p-7"
            >
              <div className="mb-6 flex items-center justify-between border-b border-[#c2c6d2]/60 pb-5">
                <div>
                  <h2 className="text-lg font-semibold text-[#191c1e]">
                    Negotiation Activity
                  </h2>

                  <p className="mt-1 text-xs text-[#737782]">
                    {timeline.length} messages and offers returned by the API
                  </p>
                </div>

                <div className="hidden items-center gap-2 text-xs font-medium text-[#00366c] sm:flex">
                  <span className="h-2 w-2 rounded-full bg-[#0b4d91]" />
                  Live API record
                </div>
              </div>

              {timeline.length === 0 ? (
                <div className="rounded-lg bg-[#f7f9fc] p-8 text-center">
                  <Gavel className="mx-auto h-8 w-8 text-[#737782]" />

                  <h3 className="mt-3 font-semibold text-[#00366c]">
                    No activity recorded yet
                  </h3>

                  <p className="mt-1 text-sm text-[#737782]">
                    Messages and offers will appear here when they are returned
                    by the negotiation API.
                  </p>
                </div>
              ) : (
                <div className="relative">
                  <div className="absolute bottom-6 left-[23px] top-6 w-px bg-[#c2c6d2]" />

                  <div className="relative flex flex-col gap-5">
                    {timeline.map((event) => (
                      <AuditEventCard key={event.id} event={event} />
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#c2c6d2] bg-white p-5 sm:p-6">
              <div>
                <h2 className="text-sm font-semibold text-[#191c1e]">
                  Record Information
                </h2>

                <p className="mt-1 max-w-2xl text-xs leading-5 text-[#737782]">
                  This record reflects the negotiation information currently
                  returned by the API. Its contents may change as participants
                  submit new messages, make offers or update the negotiation
                  status.
                </p>

                {negotiation.updated_at && (
                  <p className="mt-3 text-xs text-[#737782]">
                    Last updated: {formatDate(negotiation.updated_at)}
                  </p>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
