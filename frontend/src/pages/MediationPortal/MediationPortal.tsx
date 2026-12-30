import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Bot,
  Check,
  ChevronLeft,
  Gavel,
  HelpCircle,
  Loader2,
  Send,
  ShieldCheck,
  UserRound,
  AlertCircle,
} from "lucide-react";
import api from "../../services/api";

type User = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
};

type Property = {
  id?: string;
  property_title?: string;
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
  images?: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type Transaction = {
  id?: string;
  reference?: string;
  created_at?: string;
  updated_at?: string;
  amount?: string;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  property?: Property;
  escrow?: Escrow;
  user?: User;
};

type Escrow = {
  id?: string;
  transaction_id?: string;
  status?: string;
  released_at?: string | null;
  created_at?: string;
  transaction?: Transaction;
};

type Message = {
  id: number;
  sender: string;
  time: string;
  message: string;
  type: "agent" | "user";
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type AiResponse = {
  response?: string;
};

type ActionState =
  | "idle"
  | "disputing"
  | "releasing"
  | "refunding";

const initialMessages: Message[] = [
  {
    id: 1,
    sender: "Agent Sarah",
    time: "10:42 AM",
    message:
      "The seller is motivated but needs a faster close to secure their next asset. Can we tighten the financing window?",
    type: "agent",
  },
];

const unwrapData = <T,>(response: ApiEnvelope<T> | T): T => {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    response.data !== undefined
  ) {
    return response.data as T;
  }

  return response as T;
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
};

const formatDate = (value?: string | null): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
};

const formatTime = (value?: string | null): string => {
  if (!value) {
    return "Now";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

const formatMoney = (
  amount?: string | number,
  currency = "NGN",
): string => {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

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

export default function MediationPortal() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [escrow, setEscrow] = useState<Escrow | null>(null);
  const [property, setProperty] = useState<Property | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingProperty, setLoadingProperty] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [actionState, setActionState] =
    useState<ActionState>("idle");

  const [applied, setApplied] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(
    "Historical data suggests a compromise on the closing date (Oct 7) while maintaining a shortened 15-day financing contingency yields a strong resolution path for this transaction.",
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const searchParams = useMemo(
    () => new URLSearchParams(window.location.search),
    [],
  );

  const transactionId =
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    searchParams.get("id");

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id");

  const effectiveProperty = property || transaction?.property;

  const effectiveEscrow = escrow || transaction?.escrow;

  const escrowId = effectiveEscrow?.id;

  const transactionReference =
    transaction?.reference || "MEDIATION";

  const propertyTitle =
    effectiveProperty?.property_title ||
    "Property under mediation";

  const buyerName =
    transaction?.user?.first_name ||
    currentUser?.first_name ||
    "Buyer";

  const isBuyer =
    Boolean(
      currentUser?.id &&
        transaction?.user_id &&
        currentUser.id === transaction.user_id,
    );

  const escrowStatus =
    effectiveEscrow?.status ||
    transaction?.status ||
    "unknown";

  const canRaiseDispute =
    Boolean(escrowId) &&
    (isBuyer || !transaction?.user_id);

  const loadUser = useCallback(async () => {
    const response = await api<ApiEnvelope<User>>(
      "/user/fetch-user",
    );

    const user = unwrapData<User>(response);

    setCurrentUser(user);

    return user;
  }, []);

  const loadTransaction = useCallback(
    async (id: string) => {
      const response = await api<ApiEnvelope<Transaction> | Transaction>(
        `/transaction/${encodeURIComponent(id)}`,
      );

      const data = unwrapData<Transaction>(response);

      setTransaction(data);

      if (data.escrow) {
        setEscrow(data.escrow);
      }

      if (data.property) {
        setProperty(data.property);
      }

      return data;
    },
    [],
  );

  const loadEscrow = useCallback(
    async (id: string) => {
      const response = await api<ApiEnvelope<Escrow> | Escrow>(
        `/escrow/${encodeURIComponent(id)}`,
      );

      const data = unwrapData<Escrow>(response);

      setEscrow(data);

      if (data.transaction) {
        setTransaction((current) => ({
          ...current,
          ...data.transaction,
        }));

        if (data.transaction.property) {
          setProperty(data.transaction.property);
        }
      }

      return data;
    },
    [],
  );

  const loadProperty = useCallback(
    async (id: string) => {
      setLoadingProperty(true);

      try {
        const response = await api<
          ApiEnvelope<Property> | Property
        >(`/property/${encodeURIComponent(id)}`);

        const data = unwrapData<Property>(response);

        setProperty(data);

        return data;
      } finally {
        setLoadingProperty(false);
      }
    },
    [],
  );

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const userPromise = loadUser();

      if (transactionId) {
        const transactionData = await loadTransaction(
          transactionId,
        );

        const resolvedEscrowId =
          transactionData.escrow?.id;

        const resolvedPropertyId =
          transactionData.property_id ||
          transactionData.property?.id;

        if (resolvedEscrowId) {
          try {
            await loadEscrow(transactionId);
          } catch {
            /*
             * The transaction endpoint already includes escrow
             * information. If the dedicated escrow endpoint
             * cannot be loaded, retain the transaction data.
             */
          }
        }

        if (
          resolvedPropertyId &&
          !transactionData.property
        ) {
          try {
            await loadProperty(resolvedPropertyId);
          } catch {
            /*
             * Property information is optional because the
             * transaction endpoint may already contain it.
             */
          }
        }
      } else if (propertyId) {
        await loadProperty(propertyId);
      }

      await userPromise;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [
    loadEscrow,
    loadProperty,
    loadTransaction,
    loadUser,
    propertyId,
    transactionId,
  ]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const askAi = useCallback(async () => {
    if (aiLoading) {
      return;
    }

    setAiLoading(true);
    setAiError("");

    try {
      const prompt = [
        "I am viewing an active real-estate transaction mediation.",
        `Property: ${propertyTitle}.`,
        `Transaction reference: ${transactionReference}.`,
        `Transaction status: ${
          transaction?.status || "unknown"
        }.`,
        `Escrow status: ${escrowStatus}.`,
        `Buyer: ${buyerName}.`,
        "Suggest a concise, neutral compromise for the parties.",
        "Do not invent transaction facts.",
        "Return only the suggested mediation text.",
      ].join(" ");

      const response = await api<
        ApiEnvelope<AiResponse> | AiResponse
      >("/ai/assistant", {
        method: "POST",
        body: JSON.stringify({
          prompt,
        }),
      });

      const data = unwrapData<AiResponse>(response);

      if (!data?.response) {
        throw new Error(
          "The AI assistant returned no suggestion.",
        );
      }

      setAiSuggestion(data.response);
    } catch (requestError) {
      setAiError(getErrorMessage(requestError));
    } finally {
      setAiLoading(false);
    }
  }, [
    aiLoading,
    buyerName,
    escrowStatus,
    propertyTitle,
    transaction?.status,
    transactionReference,
  ]);

  const applyCompromise = () => {
    setApplied(true);

    setDraft(
      "I propose closing on Oct 7 with a shortened 15-day financing contingency.",
    );
  };

  const handleSend = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const message = draft.trim();

    if (!message) {
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: Date.now(),
        sender:
          currentUser?.first_name
            ? `${currentUser.first_name}${
                currentUser.last_name
                  ? ` ${currentUser.last_name}`
                  : ""
              }`
            : "You",
        time: "Now",
        message,
        type: "user",
      },
    ]);

    setDraft("");
  };

  const handleRaiseDispute = async () => {
    if (!escrowId || actionState !== "idle") {
      return;
    }

    setActionError("");
    setActionState("disputing");

    try {
      await api(
        `/escrow/dispute/${encodeURIComponent(escrowId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reason:
              draft.trim() ||
              "Buyer requested mediation/dispute review.",
          }),
        },
      );

      setMessages((current) => [
        ...current,
        {
          id: Date.now(),
          sender: "System",
          time: "Now",
          message:
            "The dispute has been raised successfully. An administrator will review and resolve it.",
          type: "agent",
        },
      ]);

      await loadEscrow(
        transaction?.id || transactionId || "",
      ).catch(() => undefined);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setActionState("idle");
    }
  };

  const handleRelease = async () => {
    if (!escrowId || actionState !== "idle") {
      return;
    }

    const confirmed = window.confirm(
      "Confirm that the property has been received and release the escrow funds to the seller?",
    );

    if (!confirmed) {
      return;
    }

    setActionError("");
    setActionState("releasing");

    try {
      await api(
        `/escrow/release/${encodeURIComponent(escrowId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reason:
              "Buyer confirmed property receipt through mediation.",
          }),
        },
      );

      setMessages((current) => [
        ...current,
        {
          id: Date.now(),
          sender: "System",
          time: "Now",
          message:
            "Escrow was released successfully and the seller payout was initiated.",
          type: "agent",
        },
      ]);

      await loadEscrow(
        transaction?.id || transactionId || "",
      ).catch(() => undefined);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setActionState("idle");
    }
  };

  const handleRefund = async () => {
    if (!escrowId || actionState !== "idle") {
      return;
    }

    const confirmed = window.confirm(
      "Request a refund of the escrow funds to the buyer?",
    );

    if (!confirmed) {
      return;
    }

    setActionError("");
    setActionState("refunding");

    try {
      await api(
        `/escrow/refund/${encodeURIComponent(escrowId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reason:
              "Refund requested following mediation.",
          }),
        },
      );

      setMessages((current) => [
        ...current,
        {
          id: Date.now(),
          sender: "System",
          time: "Now",
          message:
            "The refund request was submitted. Refund processing is controlled by the escrow authorization rules.",
          type: "agent",
        },
      ]);

      await loadEscrow(
        transaction?.id || transactionId || "",
      ).catch(() => undefined);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setActionState("idle");
    }
  };

  const handleAccept = async () => {
    if (!escrowId) {
      setActionError(
        "No escrow record is available for this transaction.",
      );
      return;
    }

    await handleRelease();
  };

  const handleCounter = async () => {
    if (draft.trim()) {
      setMessages((current) => [
        ...current,
        {
          id: Date.now(),
          sender: "You",
          time: "Now",
          message: draft.trim(),
          type: "user",
        },
      ]);

      setDraft("");
      return;
    }

    if (canRaiseDispute) {
      await handleRaiseDispute();
      return;
    }

    setActionError(
      "Enter a counter-proposal before selecting Counter.",
    );
  };

  const isBusy = actionState !== "idle";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5 text-[#191c1e]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-[#00366c]" />
          <p className="text-sm text-[#737782]">
            Loading mediation details...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] text-[#191c1e] antialiased">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 backdrop-blur-md md:px-8">
        <button
          type="button"
          onClick={() => window.history.back()}
          aria-label="Go back"
          className="rounded-full p-2 text-[#424751] transition hover:bg-[#eceef1] active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <h1 className="text-xl font-bold tracking-tight text-[#00366c]">
          Mediation
        </h1>

        <button
          type="button"
          onClick={() => {
            window.alert(
              "Mediation records are protected. Use the discussion area to communicate your proposal.",
            );
          }}
          aria-label="Mediation help"
          className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1] active:scale-95"
        >
          <HelpCircle className="h-5 w-5" />
        </button>
      </header>

      <main className="mx-auto w-full max-w-4xl pb-32">
        {error && (
          <section className="border-b border-[#f3b4b4] bg-[#fff5f5] px-5 py-4 md:px-8">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#ba1a1a]" />

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#8f1515]">
                  Unable to load complete mediation data
                </p>

                <p className="mt-1 text-sm text-[#6f1d1d]">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={() => void loadPage()}
                  className="mt-3 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  Try again
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Mediation header */}
        <section className="border-b border-[#e0e3e6] bg-white px-5 py-6 md:px-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffc641] px-3 py-1.5 text-xs font-semibold text-[#261a00]">
              <Gavel className="h-3.5 w-3.5" />
              {escrowStatus === "disputed"
                ? "Active Dispute"
                : "Mediation"}
            </span>

            <span className="text-xs font-medium text-[#737782]">
              Ref: #{transactionReference}
            </span>

            {effectiveEscrow?.status && (
              <span className="rounded-full bg-[#eef1f5] px-3 py-1.5 text-xs font-medium capitalize text-[#424751]">
                {effectiveEscrow.status.replace(
                  /_/g,
                  " ",
                )}
              </span>
            )}
          </div>

          <h2 className="text-2xl font-bold leading-8 tracking-tight text-[#191c1e] md:text-3xl">
            Offer Term Resolution
          </h2>

          <p className="mt-1 text-sm leading-6 text-[#424751] md:text-base">
            {propertyTitle}
          </p>

          {effectiveProperty && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#737782]">
              {effectiveProperty.city && (
                <span>
                  Location:{" "}
                  <strong className="font-semibold text-[#424751]">
                    {effectiveProperty.city}
                    {effectiveProperty.state
                      ? `, ${effectiveProperty.state}`
                      : ""}
                  </strong>
                </span>
              )}

              {effectiveProperty.price && (
                <span>
                  Value:{" "}
                  <strong className="font-semibold text-[#424751]">
                    {formatMoney(
                      effectiveProperty.price,
                      effectiveProperty.currency ||
                        transaction?.currency ||
                        "NGN",
                    )}
                  </strong>
                </span>
              )}

              {transaction?.amount && (
                <span>
                  Transaction:{" "}
                  <strong className="font-semibold text-[#424751]">
                    {formatMoney(
                      transaction.amount,
                      transaction.currency || "NGN",
                    )}
                  </strong>
                </span>
              )}
            </div>
          )}

          {loadingProperty && (
            <div className="mt-3 flex items-center gap-2 text-xs text-[#737782]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading property details...
            </div>
          )}
        </section>

        {/* Comparison cards */}
        <section className="space-y-4 px-5 py-5 md:grid md:grid-cols-2 md:gap-5 md:space-y-0 md:px-8">
          {/* Buyer proposal */}
          <article className="relative overflow-hidden rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
            <div className="absolute inset-y-0 left-0 w-1 bg-[#00366c]" />

            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold tracking-wide text-[#00366c]">
                Buyer Proposal
              </h3>

              <span className="text-xs text-[#737782]">
                {transaction?.created_at
                  ? formatTime(transaction.created_at)
                  : "Current"}
              </span>
            </div>

            <div className="space-y-3 text-sm leading-6 text-[#191c1e]">
              <p>
                Transaction:{" "}
                <strong className="font-semibold">
                  {transactionReference}
                </strong>
              </p>

              <p>
                Amount:{" "}
                <strong className="font-semibold">
                  {formatMoney(
                    transaction?.amount,
                    transaction?.currency || "NGN",
                  )}
                </strong>
              </p>

              <p>
                Status:{" "}
                <strong className="font-semibold capitalize">
                  {(
                    transaction?.status || "pending"
                  ).replace(/_/g, " ")}
                </strong>
              </p>

              <p>
                Buyer:{" "}
                <strong className="font-semibold">
                  {buyerName}
                </strong>
              </p>
            </div>
          </article>

          {/* Seller / escrow counter */}
          <article className="relative overflow-hidden rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
            <div className="absolute inset-y-0 left-0 w-1 bg-[#474d5b]" />

            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold tracking-wide text-[#424751]">
                Seller Counter
              </h3>

              <span className="text-xs text-[#737782]">
                {effectiveEscrow?.created_at
                  ? formatTime(effectiveEscrow.created_at)
                  : "Current"}
              </span>
            </div>

            <div className="space-y-3 text-sm leading-6 text-[#191c1e]">
              <p>
                Escrow:{" "}
                <strong className="font-semibold capitalize">
                  {escrowStatus.replace(/_/g, " ")}
                </strong>
              </p>

              <p>
                Escrow Created:{" "}
                <strong className="font-semibold">
                  {formatDate(
                    effectiveEscrow?.created_at,
                  )}
                </strong>
              </p>

              <p>
                Released:{" "}
                <strong className="font-semibold">
                  {effectiveEscrow?.released_at
                    ? formatDate(
                        effectiveEscrow.released_at,
                      )
                    : "Not released"}
                </strong>
              </p>
            </div>
          </article>
        </section>

        {/* AI mediation suggestion */}
        <section className="px-5 py-3 md:px-8">
          <div className="rounded-xl border border-[#f6be39] bg-[#fef9eb] p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ffdfa0]">
                  <Bot className="h-5 w-5 text-[#795900]" />
                </div>

                <div>
                  <h3 className="text-sm font-semibold tracking-wide text-[#795900]">
                    Heritage AI Suggestion
                  </h3>

                  <p className="text-xs text-[#715300]">
                    Data-backed compromise
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void askAi()}
                disabled={aiLoading}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#795900] transition hover:bg-[#ffedc2] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {aiError && (
              <div className="mb-3 rounded-lg border border-[#f3b4b4] bg-white/70 p-3 text-xs text-[#8f1515]">
                {aiError}
              </div>
            )}

            <p className="text-sm leading-6 text-[#191c1e] md:text-base">
              {aiSuggestion}
            </p>

            <button
              type="button"
              onClick={applyCompromise}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#795900] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#604700] active:scale-[0.99]"
            >
              {applied ? (
                <>
                  <Check className="h-4 w-4" />
                  Compromise Applied
                </>
              ) : (
                <>
                  <Bot className="h-4 w-4" />
                  Apply AI Compromise
                </>
              )}
            </button>
          </div>
        </section>

        {/* Moderated discussion */}
        <section className="mt-3 border-t border-[#c2c6d2] bg-[#f7f9fc] px-5 py-6 md:px-8">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold tracking-wide text-[#191c1e]">
                Moderated Discussion
              </h3>

              <p className="mt-1 text-xs text-[#737782]">
                Messages entered here are displayed in this
                mediation session.
              </p>
            </div>

            <div className="hidden items-center gap-1.5 rounded-full bg-[#d5e3ff] px-3 py-1.5 text-xs font-medium text-[#00366c] sm:flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Protected
            </div>
          </div>

          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.type === "user"
                    ? "justify-end"
                    : ""
                }`}
              >
                {message.type === "agent" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e0e3e6]">
                    <UserRound className="h-4 w-4 text-[#424751]" />
                  </div>
                )}

                <div
                  className={`max-w-[88%] rounded-2xl border p-3 sm:max-w-[75%] ${
                    message.type === "user"
                      ? "rounded-tr-none border-[#00366c] bg-[#00366c] text-white"
                      : "rounded-tl-none border-[#c2c6d2] bg-white text-[#191c1e]"
                  }`}
                >
                  <p className="text-sm leading-6">
                    {message.message}
                  </p>

                  <span
                    className={`mt-1 block text-[10px] ${
                      message.type === "user"
                        ? "text-[#d5e3ff]"
                        : "text-[#737782]"
                    }`}
                  >
                    {message.sender} • {message.time}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Chat input */}
          <form
            onSubmit={handleSend}
            className="mt-6"
          >
            <div className="relative">
              <input
                type="text"
                value={draft}
                onChange={(event) =>
                  setDraft(event.target.value)
                }
                placeholder="Type your counter-proposal..."
                className="w-full rounded-full border border-[#c2c6d2] bg-white py-3 pl-4 pr-14 text-sm text-[#191c1e] outline-none transition placeholder:text-[#737782] focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
              />

              <button
                type="submit"
                aria-label="Send message"
                disabled={!draft.trim()}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#00366c] text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>

        {/* Action feedback */}
        {actionError && (
          <section className="mx-5 mb-6 rounded-xl border border-[#f3b4b4] bg-[#fff5f5] p-4 md:mx-8">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-[#ba1a1a]" />

              <div>
                <p className="text-sm font-semibold text-[#8f1515]">
                  Action could not be completed
                </p>

                <p className="mt-1 text-sm text-[#6f1d1d]">
                  {actionError}
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Transactional action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#c2c6d2] bg-white/95 px-5 pb-5 pt-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-lg md:px-8">
        <div className="mx-auto flex max-w-4xl gap-3">
          <button
            type="button"
            onClick={() => void handleCounter()}
            disabled={isBusy}
            className="flex-1 rounded-xl border border-[#00366c] bg-white px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionState === "disputing" ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Raising...
              </span>
            ) : (
              "Counter"
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleAccept()}
            disabled={
              isBusy ||
              !escrowId ||
              escrowStatus === "released"
            }
            className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionState === "releasing" ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Releasing...
              </span>
            ) : escrowStatus === "released" ? (
              "Accepted"
            ) : (
              "Accept"
            )}
          </button>
        </div>

        {/* Refund is intentionally separate because the backend
            explicitly documents this operation as ADMIN-only. */}
        {escrowId && (
          <div className="mx-auto mt-2 flex max-w-4xl justify-end">
            <button
              type="button"
              onClick={() => void handleRefund()}
              disabled={isBusy}
              className="px-2 py-1 text-xs font-medium text-[#737782] transition hover:text-[#ba1a1a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {actionState === "refunding"
                ? "Requesting refund..."
                : "Refund"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
