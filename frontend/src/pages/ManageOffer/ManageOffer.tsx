import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

type Contingency = {
  id: string;
  title: string;
  description: string;
  checked: boolean;
};

const DEFAULT_PROPERTY = {
  name: "Skyview Residences",
  location: "Victoria Island, Lagos",
  listingPrice: 1250000,
};

const INITIAL_CONTINGENCIES: Contingency[] = [
  {
    id: "inspection",
    title: "Inspection",
    description: "7-day professional window",
    checked: true,
  },
  {
    id: "appraisal",
    title: "Appraisal",
    description: "Must meet purchase price",
    checked: true,
  },
  {
    id: "financing",
    title: "Financing",
    description: "Conventional 20% down",
    checked: true,
  },
  {
    id: "home-sale",
    title: "Home Sale",
    description: "Pending prior sale",
    checked: false,
  },
];

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);

export default function ManageOffer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const property = useMemo(
    () => ({
      name: searchParams.get("name") || DEFAULT_PROPERTY.name,
      location: searchParams.get("location") || DEFAULT_PROPERTY.location,
      listingPrice:
        Number(searchParams.get("price")) || DEFAULT_PROPERTY.listingPrice,
    }),
    [searchParams],
  );

  const [offerPrice, setOfferPrice] = useState(
    property.listingPrice - 5000,
  );
  const [deposit, setDeposit] = useState(25000);
  const [closingDate, setClosingDate] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [provisions, setProvisions] = useState("");
  const [contingencies, setContingencies] = useState(
    INITIAL_CONTINGENCIES,
  );
  const [message, setMessage] = useState<
    "saved" | "submitted" | null
  >(null);

  const priceVariance = offerPrice - property.listingPrice;

  const variancePercent =
    property.listingPrice > 0
      ? Math.abs((priceVariance / property.listingPrice) * 100)
      : 0;

  const estimatedFees = offerPrice * 0.05;
  const netToSeller = Math.max(0, offerPrice - estimatedFees);

  const toggleContingency = (id: string) => {
    setContingencies((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, checked: !item.checked }
          : item,
      ),
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("submitted");
  };

  const handleSaveDraft = () => {
    setMessage("saved");
  };

  const handleCounterOffer = () => {
    setOfferPrice(property.listingPrice);
    setMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-slate-50/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-5 md:px-12">
          <Link
            to="/"
            className="flex items-center gap-3 transition-opacity hover:opacity-80"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-white">
              <span className="material-symbols-outlined">
                home_work
              </span>
            </div>

            <span className="text-xl font-bold tracking-tight text-[#00366c]">
              DomyHeritage
            </span>
          </Link>

          <div className="flex items-center gap-2 md:gap-4">
            <button
              type="button"
              aria-label="Search"
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200"
            >
              <span className="material-symbols-outlined">
                search
              </span>
            </button>

            <Link
              to="/settings"
              aria-label="Settings"
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200"
            >
              <span className="material-symbols-outlined">
                settings
              </span>
            </Link>

            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0b4d91] text-sm font-bold text-white"
            >
              DP
            </Link>
          </div>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-20 border-r border-slate-200 bg-white md:block">
        <div className="flex flex-col items-center gap-6 py-6">
          <Link
            to="/messages"
            className="flex w-14 flex-col items-center rounded-xl p-3 text-slate-500 transition hover:bg-slate-100"
          >
            <span className="material-symbols-outlined">
              forum
            </span>
            <span className="mt-1 text-[10px] font-semibold">
              Chats
            </span>
          </Link>

          <div className="flex w-14 flex-col items-center rounded-xl bg-[#00366c]/10 p-3 text-[#00366c]">
            <span
              className="material-symbols-outlined"
              style={{
                fontVariationSettings: "'FILL' 1",
              }}
            >
              handshake
            </span>
            <span className="mt-1 text-[10px] font-bold">
              Offers
            </span>
          </div>

          <Link
            to="/transactions"
            className="flex w-14 flex-col items-center rounded-xl p-3 text-slate-500 transition hover:bg-slate-100"
          >
            <span className="material-symbols-outlined">
              description
            </span>
            <span className="mt-1 text-[10px]">
              Records
            </span>
          </Link>

          <Link
            to="/dashboard"
            className="flex w-14 flex-col items-center rounded-xl p-3 text-slate-500 transition hover:bg-slate-100"
          >
            <span className="material-symbols-outlined">
              analytics
            </span>
            <span className="mt-1 text-[10px]">
              Insights
            </span>
          </Link>
        </div>
      </aside>

      <main className="pb-24 md:ml-20 md:pb-10">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-6 md:px-8 md:py-8 lg:px-10">
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                <Link
                  to="/properties"
                  className="hover:text-[#00366c]"
                >
                  Properties
                </Link>
                <span>/</span>
                <span>Manage Offer</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] md:text-3xl">
                Manage Offer
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Prepare and submit a formal offer for{" "}
                <span className="font-semibold text-slate-700">
                  {property.name}
                </span>
                .
              </p>
            </div>

            <span className="inline-flex w-fit items-center rounded-full bg-[#ffc641] px-3 py-1.5 text-xs font-semibold text-[#5c4300]">
              Active Negotiation
            </span>
          </div>

          {message === "submitted" && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
              <span className="material-symbols-outlined">
                check_circle
              </span>

              <div>
                <p className="font-semibold">
                  Offer ready for submission
                </p>
                <p className="text-sm">
                  Your offer details have been validated and are
                  ready to be sent to the property representative.
                </p>
              </div>
            </div>
          )}

          {message === "saved" && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
              <span className="material-symbols-outlined">
                save
              </span>

              <div>
                <p className="font-semibold">Draft saved</p>
                <p className="text-sm">
                  Your current offer details have been saved for
                  review.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <div className="mb-6 flex items-center gap-3">
                  <span className="material-symbols-outlined text-3xl text-[#00366c]">
                    description
                  </span>

                  <div>
                    <h2 className="text-xl font-bold text-[#00366c]">
                      Draft Formal Offer
                    </h2>

                    <p className="text-sm text-slate-500">
                      {property.location}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="offer-price"
                        className="mb-2 block text-sm font-semibold text-slate-600"
                      >
                        Offer Price{" "}
                        <span className="text-red-600">*</span>
                      </label>

                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-500">
                          $
                        </span>

                        <input
                          id="offer-price"
                          required
                          type="number"
                          min="1"
                          value={offerPrice || ""}
                          onChange={(event) =>
                            setOfferPrice(
                              Number(event.target.value),
                            )
                          }
                          className="w-full rounded-xl border-0 border-b-2 border-slate-300 bg-slate-100 py-3 pl-8 pr-4 text-lg font-semibold outline-none transition focus:border-[#00366c] focus:ring-0"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="deposit"
                        className="mb-2 block text-sm font-semibold text-slate-600"
                      >
                        Deposit Amount
                      </label>

                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                          $
                        </span>

                        <input
                          id="deposit"
                          type="number"
                          min="0"
                          value={deposit || ""}
                          onChange={(event) =>
                            setDeposit(
                              Number(event.target.value),
                            )
                          }
                          className="w-full rounded-xl border-0 border-b-2 border-slate-300 bg-slate-100 py-3 pl-8 pr-4 outline-none transition focus:border-[#00366c] focus:ring-0"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="closing-date"
                        className="mb-2 flex items-center gap-1 text-sm font-semibold text-slate-600"
                      >
                        Preferred Closing Date
                        <span className="material-symbols-outlined text-sm">
                          calendar_month
                        </span>
                      </label>

                      <input
                        id="closing-date"
                        type="date"
                        value={closingDate}
                        onChange={(event) =>
                          setClosingDate(event.target.value)
                        }
                        className="w-full rounded-xl border-0 border-b-2 border-slate-300 bg-slate-100 px-4 py-3 outline-none transition focus:border-[#00366c] focus:ring-0"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="expiration-date"
                        className="mb-2 block text-sm font-semibold text-slate-600"
                      >
                        Offer Expiration Date
                      </label>

                      <input
                        id="expiration-date"
                        type="date"
                        value={expirationDate}
                        onChange={(event) =>
                          setExpirationDate(event.target.value)
                        }
                        className="w-full rounded-xl border-0 border-b-2 border-slate-300 bg-slate-100 px-4 py-3 outline-none transition focus:border-[#00366c] focus:ring-0"
                      />
                    </div>
                  </div>

                  <div>
                    <p className="mb-3 text-sm font-semibold text-slate-600">
                      Contingencies &amp; Terms
                    </p>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {contingencies.map((item) => (
                        <label
                          key={item.id}
                          className={`flex cursor-pointer items-start rounded-xl border p-4 transition ${
                            item.checked
                              ? "border-[#00366c]/30 bg-[#00366c]/5"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() =>
                              toggleContingency(item.id)
                            }
                            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-[#00366c] focus:ring-[#00366c]"
                          />

                          <span className="ml-3">
                            <span className="block text-sm font-semibold">
                              {item.title}
                            </span>

                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {item.description}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="provisions"
                      className="mb-2 block text-sm font-semibold text-slate-600"
                    >
                      Additional Provisions
                    </label>

                    <textarea
                      id="provisions"
                      value={provisions}
                      onChange={(event) =>
                        setProvisions(event.target.value)
                      }
                      rows={4}
                      placeholder="Enter any custom clauses or requests..."
                      className="w-full resize-none rounded-xl border-0 border-b-2 border-slate-300 bg-slate-100 px-4 py-3 outline-none transition focus:border-[#00366c] focus:ring-0"
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="rounded-xl px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      Save as Draft
                    </button>

                    <button
                      type="submit"
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.98]"
                    >
                      <span className="material-symbols-outlined text-lg">
                        send
                      </span>
                      Finalize &amp; Submit
                    </button>
                  </div>
                </form>
              </div>
            </section>

            <aside className="space-y-6 lg:col-span-5">
              <div className="relative overflow-hidden rounded-2xl border border-[#00366c] bg-[#0b4d91] p-6 text-white shadow-lg">
                <div className="absolute -right-6 -top-8 opacity-10">
                  <span
                    className="material-symbols-outlined text-[170px]"
                    style={{
                      fontVariationSettings: "'FILL' 1",
                    }}
                  >
                    verified
                  </span>
                </div>

                <div className="relative z-10">
                  <div className="mb-6 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
                        Strategic Intelligence
                      </p>

                      <h2 className="mt-1 text-xl font-bold">
                        Heritage Confidence Score
                      </h2>
                    </div>

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-xl font-bold backdrop-blur-md">
                      94
                    </div>
                  </div>

                  <div className="mb-7 space-y-4">
                    {[
                      ["Market Competitiveness", 90],
                      ["Timeline Alignment", 85],
                      ["Risk Assessment", 98],
                    ].map(([label, percentage]) => (
                      <div
                        key={String(label)}
                        className="flex items-center justify-between gap-4"
                      >
                        <span className="text-xs text-blue-100">
                          {label}
                        </span>

                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/20">
                          <div
                            className="h-full rounded-full bg-[#ffc641]"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-sm italic leading-6 text-blue-100">
                    “This offer is positioned competitively against
                    current market trends. Finalizing promptly may
                    improve negotiation leverage.”
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                  Financial Summary
                </h2>

                <div className="space-y-1">
                  <div className="flex justify-between border-b border-slate-200 py-3 text-sm">
                    <span className="text-slate-500">
                      Listing Price
                    </span>

                    <span className="font-bold">
                      {formatCurrency(property.listingPrice)}
                    </span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200 py-3 text-sm">
                    <span className="text-slate-500">
                      Proposed Offer
                    </span>

                    <span className="font-bold text-[#00366c]">
                      {formatCurrency(offerPrice)}
                    </span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200 py-3 text-sm">
                    <span className="text-slate-500">
                      Price Variance
                    </span>

                    <span
                      className={`font-bold ${
                        priceVariance <= 0
                          ? "text-red-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {priceVariance > 0 ? "+" : ""}
                      {formatCurrency(priceVariance)} (
                      {variancePercent.toFixed(1)}%)
                    </span>
                  </div>

                  <div className="flex justify-between py-4">
                    <span className="text-lg font-semibold">
                      Net to Seller
                    </span>

                    <span className="text-lg font-bold text-[#00366c]">
                      {formatCurrency(netToSeller)}
                    </span>
                  </div>

                  <p className="text-[11px] leading-5 text-slate-400">
                    *Estimated after common agent commissions and
                    closing fees.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Offer Details
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {property.name}
                    </p>
                  </div>

                  <span className="material-symbols-outlined text-[#00366c]">
                    handshake
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      Deposit
                    </span>

                    <span className="font-semibold">
                      {formatCurrency(deposit)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      Active terms
                    </span>

                    <span className="font-semibold">
                      {
                        contingencies.filter(
                          (item) => item.checked,
                        ).length
                      }
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      Custom provisions
                    </span>

                    <span className="font-semibold">
                      {provisions.trim() ? "Added" : "None"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setMessage("submitted")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-4 font-semibold text-white shadow-md transition hover:bg-[#0b4d91] active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined">
                    send
                  </span>
                  Finalize Agreement &amp; Submit
                </button>

                <button
                  type="button"
                  onClick={handleCounterOffer}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] bg-white px-6 py-4 font-semibold text-[#00366c] transition hover:bg-[#00366c]/5 active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined">
                    replay
                  </span>
                  Draft Counter Offer
                </button>

                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="py-2 text-sm font-semibold text-slate-500 hover:text-[#00366c] hover:underline"
                >
                  Save as Draft for Review
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <button
        type="button"
        onClick={() => navigate("/ai-assistant")}
        aria-label="Open Heritage AI"
        className="fixed bottom-20 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#d4a017] to-[#b8860b] text-white shadow-2xl transition hover:scale-105 active:scale-95 md:bottom-8 md:right-8"
      >
        <span className="material-symbols-outlined text-2xl">
          chat
        </span>
      </button>

      
    </div>
  );
}
