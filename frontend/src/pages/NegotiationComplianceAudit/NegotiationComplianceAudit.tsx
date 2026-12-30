import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Gavel,
  Handshake,
  Info,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";

type NegotiationPerson = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
};

type NegotiationProperty = {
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

type NegotiationMessage = {
  id: string;
  body?: string;
  message?: string;
  sender_id?: string;
  sender?: NegotiationPerson;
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
  sender?: NegotiationPerson;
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
  agreed_at?: string;
  property?: NegotiationProperty;
  tenant?: NegotiationPerson;
  landlord?: NegotiationPerson;
  messages?: NegotiationMessage[];
  offers?: NegotiationOffer[];
};

type TimelineEvent = {
  id: string;
  title: string;
  actor: string;
  timestamp?: string;
  description?: string;
  icon: typeof MessageCircle;
  tone: "blue" | "gold" | "slate" | "green";
  details?: {
    label: string;
    value: string;
  }[];
};

const unwrapData = (response: unknown): any => {
  let value: any = response;

  for (let index = 0; index < 5; index += 1) {
    if (
      value &&
      typeof value === "object" &&
      "data" in value
    ) {
      value = value.data;
    } else {
      break;
    }
  }

  return value;
};

const extractNegotiations = (
  response: unknown,
): NegotiationRecord[] => {
  const payload = unwrapData(response);

  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is NegotiationRecord =>
        Boolean(item && item.id),
    );
  }

  const records =
    payload?.data ||
    payload?.items ||
    payload?.negotiations ||
    payload?.results ||
    [];

  return Array.isArray(records)
    ? records.filter(
        (item: any): item is NegotiationRecord =>
          Boolean(item && item.id),
      )
    : [];
};

const extractNegotiation = (
  response: unknown,
): NegotiationRecord | null => {
  const payload = unwrapData(response);

  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload.negotiation || payload;

  return record?.id ? record as NegotiationRecord : null;
};

const formatDate = (value?: string | null) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatAmount = (
  amount?: number | string | null,
  currency?: string,
) => {
  if (
    amount === null ||
    amount === undefined ||
    amount === ""
  ) {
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
  person?: NegotiationPerson | null,
) => {
  if (!person) return "Not available";

  return [
    person.first_name,
    person.last_name,
  ]
    .filter(Boolean)
    .join(" ") || "Not available";
};

const getActor = (
  sender: NegotiationPerson | undefined,
  senderId: string | undefined,
  negotiation: NegotiationRecord,
) => {
  if (sender) {
    return fullName(sender);
  }

  if (
    senderId &&
    senderId === negotiation.tenant_id
  ) {
    return fullName(negotiation.tenant);
  }

  if (
    senderId &&
    senderId === negotiation.landlord_id
  ) {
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

function AuditEventCard({
  event,
}: {
  event: TimelineEvent;
}) {
  const Icon = event.icon;
  const tone = toneClasses[event.tone];

  return (
    <div className="relative flex gap-3 sm:gap-5">
      <div className="relative z-10 flex w-12 shrink-0 justify-center">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 bg-white shadow-sm ${tone.icon}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <article
        className={`min-w-0 flex-1 rounded-xl border bg-white p-4 shadow-sm sm:p-6 ${tone.card}`}
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[#191c1e]">
              {event.title}
            </h3>

            <span className="rounded-full bg-[#e6e8eb] px-2.5 py-1 text-[11px] font-medium text-[#424751]">
              {event.actor}
            </span>
          </div>

          <time className="shrink-0 text-xs text-[#737782]">
            {formatDate(event.timestamp)}
          </time>
        </div>

        {event.description && (
          <p className="mb-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#424751]">
            {event.description}
          </p>
        )}

        {event.details && event.details.length > 0 && (
          <div className="grid gap-3 rounded-lg border border-[#c2c6d2]/60 bg-[#f2f4f7] p-4 sm:grid-cols-2">
            {event.details.map((detail) => (
              <div key={detail.label}>
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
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

export default function NegotiationComplianceAudit() {
  const [searchParams, setSearchParams] = useSearchParams();

  const negotiationId =
    searchParams.get("negotiationId") || "";

  const [negotiations, setNegotiations] =
    useState<NegotiationRecord[]>([]);

  const [negotiation, setNegotiation] =
    useState<NegotiationRecord | null>(null);

  const [search, setSearch] = useState("");

  const [listLoading, setListLoading] =
    useState(true);

  const [detailLoading, setDetailLoading] =
    useState(false);

  const [listError, setListError] =
    useState("");

  const [detailError, setDetailError] =
    useState("");

  const [exporting, setExporting] =
    useState(false);

  const loadNegotiations = useCallback(async () => {
    setListLoading(true);
    setListError("");

    try {
      const response = await api<unknown>(
        "/booking/my-negotiations",
        {
          method: "GET",
        },
      );

      setNegotiations(
        extractNegotiations(response),
      );
    } catch (error) {
      setListError(
        error instanceof Error
          ? error.message
          : "Unable to load negotiations.",
      );
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadNegotiation = useCallback(
    async (id: string) => {
      if (!id) {
        setNegotiation(null);
        setDetailError("");
        setDetailLoading(false);
        return;
      }

      setDetailLoading(true);
      setDetailError("");
      setNegotiation(null);

      try {
        const response = await api<unknown>(
          `/booking/negotiations/${encodeURIComponent(id)}`,
          {
            method: "GET",
          },
        );

        const record = extractNegotiation(response);

        if (!record) {
          throw new Error(
            "The negotiation record could not be found.",
          );
        }

        setNegotiation(record);
      } catch (error) {
        setDetailError(
          error instanceof Error
            ? error.message
            : "Unable to load the negotiation record.",
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadNegotiations();
  }, [loadNegotiations]);

  useEffect(() => {
    void loadNegotiation(negotiationId);
  }, [negotiationId, loadNegotiation]);

  const filteredNegotiations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return negotiations;

    return negotiations.filter((item) => {
      const values = [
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

      return values.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query),
      );
    });
  }, [negotiations, search]);

  const openNegotiation = (id: string) => {
    const next = new URLSearchParams(searchParams);

    next.set("negotiationId", id);

    setSearchParams(next);
  };

  const returnToNegotiations = () => {
    const next = new URLSearchParams(searchParams);

    next.delete("negotiationId");

    setSearchParams(next);
  };

  const timeline: TimelineEvent[] = useMemo(() => {
    if (!negotiation) return [];

    const messages: TimelineEvent[] = (
      negotiation.messages || []
    ).map((message) => ({
      id: `message-${message.id}`,
      title: "Negotiation Message",
      actor: getActor(
        message.sender,
        message.sender_id,
        negotiation,
      ),
      timestamp: message.created_at,
      description:
        message.body ||
        message.message ||
        "Message content unavailable.",
      icon: MessageCircle,
      tone: "blue",
    }));

    const offers: TimelineEvent[] = (
      negotiation.offers || []
    ).map((offer) => {
      const status = String(
        offer.status || offer.decision || "",
      ).toLowerCase();

      const accepted = status === "accepted";

      const rejected = status === "rejected";

      return {
        id: `offer-${offer.id}`,
        title: "Negotiation Offer",
        actor: getActor(
          offer.sender,
          offer.sender_id,
          negotiation,
        ),
        timestamp:
          offer.created_at || offer.updated_at,
        description: offer.message || undefined,
        icon: Handshake,
        tone: accepted
          ? "green"
          : rejected
            ? "slate"
            : "gold",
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
            value: offer.status ||
              offer.decision ||
              "Not specified",
          },
          ...(offer.updated_at
            ? [
                {
                  label: "Last Updated",
                  value: formatDate(offer.updated_at),
                },
              ]
            : []),
        ],
      };
    });

    const events: TimelineEvent[] = [
      {
        id: `created-${negotiation.id}`,
        title: "Negotiation Created",
        actor: "System",
        timestamp: negotiation.created_at,
        description:
          "The negotiation record was created.",
        icon: FileText,
        tone: "slate",
      },
      ...messages,
      ...offers,
    ];

    if (negotiation.agreed_at || negotiation.agreed_amount) {
      events.push({
        id: `agreement-${negotiation.id}`,
        title: "Agreed Amount Recorded",
        actor: "Negotiation Record",
        timestamp: negotiation.agreed_at,
        description:
          "An agreed amount is recorded on this negotiation.",
        icon: CheckCircle2,
        tone: "green",
        details: [
          {
            label: "Agreed Amount",
            value: formatAmount(
              negotiation.agreed_amount,
              negotiation.currency,
            ),
          },
        ],
      });
    }

    return events
      .filter((event) => Boolean(event.timestamp))
      .sort((a, b) => {
        const first = new Date(
          a.timestamp || "",
        ).getTime();

        const second = new Date(
          b.timestamp || "",
        ).getTime();

        return first - second;
      });
  }, [negotiation]);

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

  const exportLog = () => {
    if (!negotiation || exporting) return;

    setExporting(true);

    try {
      const exportData = {
        exported_at: new Date().toISOString(),
        record_type: "DomyHeritage Negotiation Activity Export",
        verification_status:
          "API record export. Independent cryptographic verification is not provided.",
        negotiation,
        activity: timeline.map((event) => ({
          id: event.id,
          title: event.title,
          actor: event.actor,
          timestamp: event.timestamp || null,
          description: event.description || null,
          details: event.details || [],
        })),
      };

      const blob = new Blob(
        [JSON.stringify(exportData, null, 2)],
        {
          type: "application/json",
        },
      );

      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download =
        `domyheritage-negotiation-${negotiation.id}.json`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
    } catch {
      setDetailError(
        "Unable to export the negotiation record.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-40 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-5 md:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            {negotiationId && (
              <button
                type="button"
                onClick={returnToNegotiations}
                aria-label="Back to negotiations"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#424751] transition hover:bg-[#eceef1] hover:text-[#00366c]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white">
              <ShieldCheck size={21} />
            </div>

            <div className="min-w-0">
              <p className="truncate text-base font-bold text-[#00366c]">
                DomyHeritage
              </p>

              <p className="text-[11px] font-medium text-[#737782]">
                Negotiation Compliance Audit
              </p>
            </div>
          </div>

          {negotiation && (
            <button
              type="button"
              onClick={exportLog}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00366c] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0b4d91] disabled:opacity-50 sm:px-4 sm:text-sm"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}

              <span className="hidden sm:inline">
                Export Negotiation Log
              </span>

              <span className="sm:hidden">
                Export
              </span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-7 px-5 py-8 pb-28 md:px-8 md:py-10 lg:px-12">
        <section>
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#00366c]" />

            <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
              DomyHeritage Negotiations
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl">
            Negotiation Compliance Audit
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#424751]">
            Review negotiation records, participants,
            submitted messages, offers and agreement
            information retrieved from the DomyHeritage API.
          </p>
        </section>

        <section className="flex items-start gap-3 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 sm:p-5">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

          <div>
            <h2 className="text-sm font-semibold text-[#191c1e]">
              API-backed Negotiation Record
            </h2>

            <p className="mt-1 text-sm leading-6 text-[#424751]">
              This audit view reflects negotiation data
              returned by the backend. Messages, offers and
              negotiation details are displayed as supplied
              by the API. This page does not independently
              verify cryptographic signatures or provide an
              immutable blockchain ledger.
            </p>
          </div>
        </section>

        {!negotiationId && (
          <>
            <section className="rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#00366c]">
                    Negotiation Records
                  </h2>

                  <p className="mt-1 text-sm text-[#737782]">
                    Select a negotiation to inspect its
                    activity and compliance information.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void loadNegotiations()}
                  disabled={listLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c2c6d2] px-3 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${
                      listLoading ? "animate-spin" : ""
                    }`}
                  />
                  Refresh
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#737782]" />

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search by negotiation ID, property, status or participant..."
                  aria-label="Search negotiations"
                  className="h-12 w-full rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] pl-12 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>
            </section>

            {listLoading ? (
              <section className="flex min-h-52 items-center justify-center rounded-xl border border-[#c2c6d2] bg-white">
                <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Loading negotiation records...
                </div>
              </section>
            ) : listError ? (
              <section className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />

                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">
                    Unable to load negotiation records
                  </h2>

                  <p className="mt-1 break-words">
                    {listError}
                  </p>

                  <button
                    type="button"
                    onClick={() => void loadNegotiations()}
                    className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    Try Again
                  </button>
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
                    ? "There are currently no negotiation records available for your account."
                    : "Try another search term."}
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

                              <p className="mt-1 break-words text-sm font-medium">
                                {fullName(item.tenant)}
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                                Landlord
                              </p>

                              <p className="mt-1 break-words text-sm font-medium">
                                {fullName(item.landlord)}
                              </p>
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                              Agreed Amount
                            </p>

                            <p className="mt-1 text-sm font-bold text-[#00366c]">
                              {formatAmount(
                                item.agreed_amount,
                                item.currency,
                              )}
                            </p>
                          </div>

                          <p className="text-xs text-[#737782]">
                            Updated:{" "}
                            {formatDate(
                              item.updated_at || item.created_at,
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            openNegotiation(item.id)
                          }
                          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                        >
                          <FileText className="h-4 w-4" />
                          View Compliance Record
                        </button>
                      </article>
                    );
                  })}
                </section>
              </>
            )}
          </>
        )}

        {negotiationId && (
          <>
            {detailLoading ? (
              <section className="flex min-h-64 items-center justify-center rounded-xl border border-[#c2c6d2] bg-white">
                <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Loading negotiation activity...
                </div>
              </section>
            ) : detailError ? (
              <section className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />

                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">
                    Unable to load negotiation record
                  </h2>

                  <p className="mt-1 break-words">
                    {detailError}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      void loadNegotiation(negotiationId)
                    }
                    className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    Try Again
                  </button>
                </div>
              </section>
            ) : negotiation ? (
              <>
                <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                      Selected Property
                    </p>

                    <h2 className="mt-1 break-words text-2xl font-bold text-[#191c1e]">
                      {propertyName}
                    </h2>

                    {propertyAddress && (
                      <p className="mt-1 text-sm text-[#737782]">
                        {propertyAddress}
                      </p>
                    )}
                  </div>

                  <span className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#c2c6d2] bg-white px-3 py-2 text-xs font-semibold capitalize text-[#00366c]">
                    <span className="h-2 w-2 rounded-full bg-[#0b4d91]" />
                    {(negotiation.status || "Unknown").replace(/_/g, " ")}
                  </span>
                </section>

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
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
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
                    {[
                      {
                        label: "Tenant",
                        person: negotiation.tenant,
                        id: negotiation.tenant_id,
                      },
                      {
                        label: "Landlord",
                        person: negotiation.landlord,
                        id: negotiation.landlord_id,
                      },
                    ].map((participant) => (
                      <div
                        key={participant.label}
                        className="rounded-lg border border-[#c2c6d2]/60 bg-[#f7f9fc] p-4"
                      >
                        <div className="flex items-center gap-2 text-[#00366c]">
                          <UserRound className="h-4 w-4" />

                          <p className="text-xs font-semibold uppercase tracking-wide">
                            {participant.label}
                          </p>
                        </div>

                        <p className="mt-2 font-semibold text-[#00366c]">
                          {fullName(participant.person)}
                        </p>

                        {participant.person?.email && (
                          <p className="mt-1 break-all text-xs text-[#737782]">
                            {participant.person.email}
                          </p>
                        )}

                        {participant.id && (
                          <p className="mt-2 break-all font-mono text-[10px] text-[#737782]">
                            {participant.id}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:p-6 md:p-7">
                  <div className="mb-6 flex flex-col gap-3 border-b border-[#c2c6d2]/60 pb-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-[#191c1e]">
                        Negotiation Audit Trail
                      </h2>

                      <p className="mt-1 text-xs text-[#737782]">
                        {timeline.length} recorded activity events
                      </p>
                    </div>

                    <span className="inline-flex w-fit items-center gap-2 text-xs font-medium text-[#00366c]">
                      <span className="h-2 w-2 rounded-full bg-green-500" />
                      Live API Record
                    </span>
                  </div>

                  {timeline.length === 0 ? (
                    <div className="rounded-lg bg-[#f7f9fc] p-8 text-center">
                      <Gavel className="mx-auto h-8 w-8 text-[#737782]" />

                      <h3 className="mt-3 font-semibold text-[#00366c]">
                        No activity recorded yet
                      </h3>

                      <p className="mt-1 text-sm text-[#737782]">
                        No timestamped messages, offers or
                        agreement information were returned
                        for this negotiation.
                      </p>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="absolute bottom-6 left-[23px] top-6 w-px bg-[#c2c6d2]" />

                      <div className="relative flex flex-col gap-5">
                        {timeline.map((event) => (
                          <AuditEventCard
                            key={event.id}
                            event={event}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-[#c2c6d2] bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-[#191c1e]">
                    Record Information
                  </h2>

                  <p className="mt-1 max-w-2xl text-xs leading-5 text-[#737782]">
                    This record reflects the negotiation
                    information currently returned by the
                    DomyHeritage API. It is an application
                    activity record, not an independently
                    verified or immutable ledger.
                  </p>

                  <div className="mt-4 grid gap-3 text-xs text-[#737782] sm:grid-cols-2">
                    <p>
                      <strong className="text-[#424751]">
                        Negotiation ID:
                      </strong>{" "}
                      <span className="break-all">
                        {negotiation.id}
                      </span>
                    </p>

                    <p>
                      <strong className="text-[#424751]">
                        Property ID:
                      </strong>{" "}
                      <span className="break-all">
                        {negotiation.property_id || "Not available"}
                      </span>
                    </p>

                    <p>
                      <strong className="text-[#424751]">
                        Created:
                      </strong>{" "}
                      {formatDate(negotiation.created_at)}
                    </p>

                    <p>
                      <strong className="text-[#424751]">
                        Last Updated:
                      </strong>{" "}
                      {formatDate(negotiation.updated_at)}
                    </p>
                  </div>
                </section>
              </>
            ) : null}
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#c2c6d2] pt-5">
          <Link
            to="/negotiation-dispute-resolution"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:text-[#0b4d91]"
          >
            <ArrowLeft className="h-4 w-4" />
            Negotiation Dispute Resolution
          </Link>

          <span className="text-xs text-[#737782]">
            DomyHeritage Negotiation Records
          </span>
        </div>
      </main>
    </div>
  );
}
