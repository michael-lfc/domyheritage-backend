import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../services/api";

interface RentalMessage {
  id: string;
  body?: string;
  message?: string;
  sender_id?: string;
  sender?: { first_name?: string; last_name?: string };
  created_at?: string;
}

interface RentalOffer {
  id: string;
  amount: number;
  currency?: string;
  message?: string;
  status: "pending" | "accepted" | "rejected" | "countered" | "withdrawn";
  created_at?: string;
}

interface Negotiation {
  id: string;
  status?: "open" | "agreed" | "closed";
  agreed_amount?: number;
  currency?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
    currency?: string;
  };
  messages?: RentalMessage[];
  offers?: RentalOffer[];
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

function unwrap<T>(response: ApiResponse<T> | T): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    (response as ApiResponse<T>).data !== undefined
  ) {
    return (response as ApiResponse<T>).data as T;
  }

  return response as T;
}

function formatMoney(amount: number, currency = "NGN") {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function NegotiationDetails() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id") ||
    "";

  const initialNegotiationId =
    searchParams.get("negotiationId") ||
    searchParams.get("negotiation_id") ||
    "";

  const [negotiationId, setNegotiationId] = useState(initialNegotiationId);
  const [negotiation, setNegotiation] = useState<Negotiation | null>(null);
  const [message, setMessage] = useState("");
  const [offerAmount, setOfferAmount] = useState("");
  const [offerMessage, setOfferMessage] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadNegotiation = useCallback(async (id: string) => {
    const response = await api<ApiResponse<Negotiation>>(
      `/booking/negotiations/${encodeURIComponent(id)}`,
    );

    const result = unwrap(response);
    setNegotiation(result);

    const propertyCurrency = result?.currency || result?.property?.currency;
    if (propertyCurrency) setCurrency(propertyCurrency);

    return result;
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);
      setError("");

      try {
        let id = initialNegotiationId;

        if (!id) {
          if (!propertyId) {
            throw new Error("Property ID is missing. Open this page from a property listing.");
          }

          const response = await api<
            ApiResponse<{
              id?: string;
              negotiation?: Negotiation;
              message?: string;
            }>
          >(
            `/booking/properties/${encodeURIComponent(propertyId)}/negotiations`,
            { method: "POST" },
          );

          const result = unwrap(response);
          id = result?.negotiation?.id || result?.id || "";

          if (!id) {
            throw new Error("The negotiation could not be started because the backend did not return an ID.");
          }
        }

        if (!active) return;

        setNegotiationId(id);

        const result = await loadNegotiation(id);

        if (!active) return;

        if (!result) throw new Error("Unable to load negotiation details.");
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load this negotiation.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [initialNegotiationId, propertyId, loadNegotiation]);

  const refresh = useCallback(async () => {
    if (!negotiationId) return;
    await loadNegotiation(negotiationId);
  }, [negotiationId, loadNegotiation]);

  // Keep both participants' conversation views synchronised.
  // Refresh every five seconds while the page is visible.
  useEffect(() => {
    if (!negotiationId) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh().catch(() => undefined);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [negotiationId, refresh]);

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const body = message.trim();
    if (!body || !negotiationId) return;

    setSending(true);
    setError("");
    setNotice("");

    try {
      await api(`/booking/negotiations/${encodeURIComponent(negotiationId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });

      setMessage("");
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  const submitOffer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const amount = Number(offerAmount);

    if (!Number.isFinite(amount) || amount <= 0 || !negotiationId) {
      setError("Enter a valid rental offer amount.");
      return;
    }

    setSending(true);
    setError("");
    setNotice("");

    try {
      await api(`/booking/negotiations/${encodeURIComponent(negotiationId)}/offers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          currency,
          ...(offerMessage.trim() ? { message: offerMessage.trim() } : {}),
        }),
      });

      setOfferAmount("");
      setOfferMessage("");
      setNotice("Your rental offer has been submitted.");
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to submit offer.");
    } finally {
      setSending(false);
    }
  };

  const decideOffer = async (
    offerId: string,
    decision: "accepted" | "rejected",
  ) => {
    if (!negotiationId) return;

    setSending(true);
    setError("");
    setNotice("");

    try {
      await api(
        `/booking/negotiations/${encodeURIComponent(negotiationId)}/offers/${encodeURIComponent(offerId)}/decision`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );

      setNotice(`Offer ${decision}.`);
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update offer.");
    } finally {
      setSending(false);
    }
  };

  const propertyName =
    negotiation?.property?.property_title ||
    negotiation?.property?.title ||
    "Rental property";

  const propertyLocation = [
    negotiation?.property?.address,
    negotiation?.property?.city,
  ].filter(Boolean).join(", ");

  const messages = negotiation?.messages || [];
  const offers = negotiation?.offers || [];
  const pendingOffer = offers.some((offer) => offer.status === "pending");

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f9fc] p-6">
        <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 text-center shadow-sm">
          Loading rental negotiation...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-5 text-sm font-semibold text-[#00366c] hover:underline"
        >
          ← Back
        </button>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                Rental negotiation
              </p>
              <h1 className="mt-2 text-2xl font-bold text-[#00366c]">
                {propertyName}
              </h1>
              {propertyLocation && (
                <p className="mt-1 text-sm text-slate-500">{propertyLocation}</p>
              )}
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold capitalize text-[#00366c]">
              {negotiation?.status || "open"}
            </span>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {notice}
            </div>
          )}

          {negotiation?.status === "agreed" && (
            <div className="mt-5 rounded-xl bg-green-50 p-4">
              <p className="font-semibold text-green-800">Rental terms agreed</p>
              {negotiation.agreed_amount !== undefined && (
                <p className="mt-1 text-lg font-bold text-green-900">
                  {formatMoney(negotiation.agreed_amount, currency)}
                </p>
              )}
              <button
                type="button"
                onClick={() => navigate(
                  `/property-details/${propertyId || negotiation.property?.id || ""}`,
                )}
                className="mt-3 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white"
              >
                Return to property
              </button>
            </div>
          )}

          <div className="mt-7">
            <h2 className="text-lg font-bold text-[#00366c]">Messages</h2>

            <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
              {messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No messages yet. Start the conversation.
                </p>
              ) : (
                messages.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <p className="text-xs font-semibold text-[#0b4d91]">
                      {[
                        item.sender?.first_name,
                        item.sender?.last_name,
                      ].filter(Boolean).join(" ") || "Participant"}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                      {item.body || item.message || ""}
                    </p>
                    {item.created_at && (
                      <p className="mt-2 text-[11px] text-slate-400">
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>

            <form onSubmit={sendMessage} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={4000}
                rows={2}
                placeholder="Write a message..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-[#00366c]"
              />
              <button
                type="submit"
                disabled={sending || !message.trim() || negotiation?.status === "closed"}
                className="rounded-xl bg-[#00366c] px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                Send message
              </button>
            </form>
          </div>

          <div className="mt-9 border-t border-slate-200 pt-6">
            <h2 className="text-lg font-bold text-[#00366c]">Rental offers</h2>

            <div className="mt-3 space-y-3">
              {offers.length === 0 ? (
                <p className="text-sm text-slate-500">No rental offers have been submitted.</p>
              ) : (
                offers.map((offer) => (
                  <article key={offer.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xl font-bold text-[#00366c]">
                        {formatMoney(offer.amount, offer.currency || currency)}
                      </p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold capitalize">
                        {offer.status}
                      </span>
                    </div>

                    {offer.message && (
                      <p className="mt-2 text-sm text-slate-600">{offer.message}</p>
                    )}

                    {offer.status === "pending" && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => void decideOffer(offer.id, "accepted")}
                          className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          Accept offer
                        </button>
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => void decideOffer(offer.id, "rejected")}
                          className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                        >
                          Reject offer
                        </button>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>

            {negotiation?.status === "open" && !pendingOffer && (
              <form onSubmit={submitOffer} className="mt-5 rounded-xl bg-slate-50 p-4">
                <h3 className="font-bold text-slate-800">Submit a rental offer</h3>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Offer amount
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={offerAmount}
                      onChange={(event) => setOfferAmount(event.target.value)}
                      placeholder="Enter amount"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3"
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700">
                    Currency
                    <input
                      value={currency}
                      readOnly
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-100 p-3"
                    />
                  </label>
                </div>

                <label className="mt-3 block text-sm font-medium text-slate-700">
                  Message (optional)
                  <textarea
                    value={offerMessage}
                    onChange={(event) => setOfferMessage(event.target.value)}
                    maxLength={1000}
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3"
                  />
                </label>

                <button
                  type="submit"
                  disabled={sending}
                  className="mt-3 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  Submit offer
                </button>
              </form>
            )}

            {negotiation?.status === "agreed" && (
              <button
                type="button"
                onClick={() => navigate(
                  `/property-details/${propertyId || negotiation.property?.id || ""}`,
                )}
                className="mt-5 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white"
              >
                Continue to rental application
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
