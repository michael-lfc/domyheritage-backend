import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  FileText,
  Lock,
  MapPin,
  PieChart,
  Send,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import api from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
}

interface Property {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bedrooms: number;
  bathrooms: number;
  parking_spaces: number;
  property_description: string;
  interior_features: string[];
  images: PropertyImage[];
  amenities: unknown[];
  reviews: unknown[];
  avg_rating: number;
  view_count: number;
  status: string;
  availability_status: string;
  is_verified: boolean;
  user?: unknown;
  created_at: string;
}

interface PropertyResponse {
  success: boolean;
  data: Property;
}

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone: string | null;
}

interface UserResponse {
  success: boolean;
  data: User;
}

interface PaymentInitializeResponse {
  message: string;
  authorization_url: string;
  access_code: string;
  reference: string;
}

const MIN_DOWN_PAYMENT = 15;

export default function MakeAnOffer() {
  const navigate = useNavigate();
  const { id: routePropertyId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  /*
   * Supports both:
   * /make-an-offer/:id
   * /make-an-offer?propertyId=...
   */
  const propertyId =
    routePropertyId || searchParams.get("propertyId") || "";

  const [property, setProperty] = useState<Property | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [offerAmount, setOfferAmount] = useState("");
  const [downPayment, setDownPayment] = useState("20");
  const [closingDate, setClosingDate] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [paymentReference, setPaymentReference] = useState("");

  /*
   * Load the actual property and logged-in user.
   */
  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setIsLoading(true);
      setLoadError("");

      if (!propertyId) {
        setLoadError(
          "No property was selected. Please return to the properties page and select a property.",
        );
        setIsLoading(false);
        return;
      }

      try {
        const [propertyResponse, userResponse] = await Promise.all([
          api<PropertyResponse>(`/property/${propertyId}`),
          api<UserResponse>("/user/fetch-user"),
        ]);

        if (!mounted) return;

        setProperty(propertyResponse.data);
        setUser(userResponse.data);

        /*
         * Use the backend property price as the initial offer amount.
         */
        const propertyPrice = Number(propertyResponse.data.price);

        if (Number.isFinite(propertyPrice) && propertyPrice > 0) {
          setOfferAmount(String(propertyPrice));
        }
      } catch (error) {
        if (!mounted) return;

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load the property and user information.",
        );
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void loadPageData();

    return () => {
      mounted = false;
    };
  }, [propertyId]);

  const numericOffer = Number(offerAmount) || 0;
  const numericDownPayment = Number(downPayment) || 0;

  const listingPrice = Number(property?.price) || 0;

  const currency = property?.currency || "NGN";

  const downPaymentAmount = useMemo(
    () => numericOffer * (numericDownPayment / 100),
    [numericOffer, numericDownPayment],
  );

  const offerPosition = useMemo(() => {
    if (!numericOffer) return "Enter an offer amount";

    if (!listingPrice) return "Offer amount entered";

    if (numericOffer >= listingPrice) {
      return "At or above listing";
    }

    if (numericOffer >= listingPrice * 0.95) {
      return "Competitive offer";
    }

    return "Below listing price";
  }, [numericOffer, listingPrice]);

  const marketStrength = useMemo(() => {
    if (!numericOffer || !listingPrice) return 0;

    if (numericOffer >= listingPrice) return 85;

    if (numericOffer >= listingPrice * 0.95) return 68;

    return 42;
  }, [numericOffer, listingPrice]);

  const isValid =
    Boolean(property) &&
    Boolean(user) &&
    numericOffer > 0 &&
    numericDownPayment >= MIN_DOWN_PAYMENT &&
    numericDownPayment <= 100 &&
    Boolean(closingDate) &&
    termsAccepted;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);

  const propertyImage =
    property?.images?.[0]?.url ||
    property?.images?.[0]?.image_url ||
    property?.images?.[0]?.secure_url ||
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85";

  /*
   * IMPORTANT:
   *
   * The supplied backend API does NOT contain an offer-submission endpoint.
   *
   * Therefore this function must NOT pretend that
   * POST /payment/initialize-payment means "submit offer".
   *
   * The payment endpoint is specifically for property purchase payment.
   *
   * We retain the existing submit UI but clearly report that the backend
   * currently has no endpoint capable of recording a formal offer.
   */
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValid || isSubmitting) return;

    setSubmitError("");

    /*
     * No offer API was supplied by the backend.
     *
     * Do not create a fake request here.
     */
    setSubmitError(
      "The backend does not currently provide an API endpoint for submitting a formal offer. The available payment endpoint is for property purchase payment, not offer submission.",
    );
  };

  /*
   * This helper is intentionally separate from handleSubmit.
   *
   * It uses the supplied payment API only for a real property purchase
   * payment flow.
   */
  const handleInitializePayment = async () => {
    if (!property || !user || !numericOffer || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const response = await api<PaymentInitializeResponse>(
        "/payment/initialize-payment",
        {
          method: "POST",
          body: JSON.stringify({
            amount: numericOffer,
            type: "property_purchase",
            property_id: property.id,
            currency: currency,
            callback_url: `${window.location.origin}/payment/callback`,
          }),
        },
      );

      setPaymentReference(response.reference);

      /*
       * Paystack provides the checkout URL.
       */
      if (response.authorization_url) {
        window.location.href = response.authorization_url;
        return;
      }

      setSubmitError(
        "Payment was initialized, but no Paystack authorization URL was returned.",
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Unable to initialize the property payment.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="rounded-2xl border border-[#c2c6d2] bg-white px-6 py-5 text-center shadow-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#00366c]/20 border-t-[#00366c]" />
          <p className="text-sm font-semibold text-[#00366c]">
            Loading property details...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !property) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="max-w-md rounded-2xl border border-[#e4b4b4] bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#fff0f0] text-[#ba1a1a]">
            <FileText size={23} />
          </div>

          <h1 className="text-lg font-bold text-[#00366c]">
            Unable to load property
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#424751]">
            {loadError || "The requested property could not be found."}
          </p>

          <button
            type="button"
            onClick={() => navigate("/properties")}
            className="mt-5 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white"
          >
            Back to Properties
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <main className="mx-auto max-w-[1280px] px-5 py-8 pb-28 md:px-12 md:py-10">
        <div className="mb-9">
          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#424751]">
            <button
              type="button"
              onClick={() => navigate("/properties")}
              className="transition hover:text-[#00366c]"
            >
              Properties
            </button>

            <ChevronRight size={14} />

            <button
              type="button"
              onClick={() =>
                navigate(`/properties/${property.id}`)
              }
              className="transition hover:text-[#00366c]"
            >
              {property.property_title}
            </button>

            <ChevronRight size={14} />

            <span className="font-bold text-[#00366c]">
              Make an Offer
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-[40px] md:leading-tight">
            Formal Purchase Offer
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
            Submit your formal offer for {property.property_title}. Review the
            details carefully before submitting.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          <div className="space-y-6 lg:col-span-8">
            <section className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm">
              <div className="flex flex-col md:flex-row">
                <div className="relative min-h-[220px] overflow-hidden bg-[#0d2948] md:w-[34%]">
                  <img
                    src={propertyImage}
                    alt={property.property_title}
                    className="absolute inset-0 h-full w-full object-cover"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-[#001b3c]/80 via-transparent to-transparent" />

                  <div className="absolute left-4 top-4">
                    <span className="rounded-full bg-[#00366c] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                      {property.is_verified
                        ? "Verified Property"
                        : "Property"}
                    </span>
                  </div>
                </div>

                <div className="flex-1 p-5 md:p-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-[#00366c]">
                        {property.property_title}
                      </h2>

                      <p className="mt-1 flex items-center gap-1.5 text-sm text-[#424751]">
                        <MapPin size={15} />
                        {property.address ||
                          [property.city, property.state]
                            .filter(Boolean)
                            .join(", ")}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#737782]">
                        Listing Price
                      </p>

                      <p className="mt-0.5 text-xl font-bold text-[#795900]">
                        {formatCurrency(listingPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#c2c6d2] pt-4">
                    <div>
                      <p className="text-[11px] text-[#737782]">Bedrooms</p>
                      <p className="mt-1 text-sm font-semibold">
                        {property.bedrooms || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[#737782]">Bathrooms</p>
                      <p className="mt-1 text-sm font-semibold">
                        {property.bathrooms || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[#737782]">Type</p>
                      <p className="mt-1 text-sm font-semibold">
                        {property.property_type || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm md:p-6">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-[#00366c]">
                  Financial Details
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Set the terms you want to submit to the property owner.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="offerAmount"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold"
                  >
                    <CircleDollarSign
                      size={17}
                      className="text-[#00366c]"
                    />
                    Offer Amount
                  </label>

                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#737782]">
                      {currency === "NGN" ? "₦" : currency}
                    </span>

                    <input
                      id="offerAmount"
                      type="number"
                      min="1"
                      value={offerAmount}
                      onChange={(event) =>
                        setOfferAmount(event.target.value)
                      }
                      className="w-full rounded-xl border-0 bg-[#edf2f7] py-3.5 pl-12 pr-4 text-sm outline-none ring-0 transition focus:bg-white focus:ring-2 focus:ring-[#00366c]"
                      placeholder="0"
                    />
                  </div>

                  <p
                    className={`mt-2 text-xs ${
                      numericOffer >= listingPrice
                        ? "text-[#795900]"
                        : "text-[#737782]"
                    }`}
                  >
                    {offerPosition}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="downPayment"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold"
                  >
                    <PieChart
                      size={17}
                      className="text-[#00366c]"
                    />
                    Down Payment
                  </label>

                  <div className="relative">
                    <input
                      id="downPayment"
                      type="number"
                      min={MIN_DOWN_PAYMENT}
                      max="100"
                      value={downPayment}
                      onChange={(event) =>
                        setDownPayment(event.target.value)
                      }
                      className="w-full rounded-xl border-0 bg-[#edf2f7] px-4 py-3.5 pr-10 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#00366c]"
                      placeholder="20"
                    />

                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#737782]">
                      %
                    </span>
                  </div>

                  <p
                    className={`mt-2 text-xs ${
                      numericDownPayment >= MIN_DOWN_PAYMENT &&
                      numericDownPayment <= 100
                        ? "text-[#737782]"
                        : "text-[#ba1a1a]"
                    }`}
                  >
                    Minimum {MIN_DOWN_PAYMENT}% required.
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="closingDate"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold"
                  >
                    <CalendarDays
                      size={17}
                      className="text-[#00366c]"
                    />
                    Desired Closing Date
                  </label>

                  <input
                    id="closingDate"
                    type="date"
                    value={closingDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(event) =>
                      setClosingDate(event.target.value)
                    }
                    className="w-full rounded-xl border-0 bg-[#edf2f7] px-4 py-3.5 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#00366c]"
                  />

                  {numericOffer > 0 && (
                    <p className="mt-2 text-xs text-[#737782]">
                      Estimated down payment:{" "}
                      <span className="font-semibold text-[#191c1e]">
                        {formatCurrency(downPaymentAmount)}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-[#00366c]">
                  Terms and Conditions
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Review the framework governing this formal offer.
                </p>
              </div>

              <div className="max-h-56 space-y-5 overflow-y-auto rounded-xl border border-[#c2c6d2]/50 bg-[#f7f9fc] p-4">
                <div className="flex gap-3">
                  <CheckCircle2
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <p className="text-sm leading-6 text-[#424751]">
                    This offer constitutes a formal expression of interest to
                    acquire the specified property. Upon acceptance, a legal
                    contract of sale may be generated.
                  </p>
                </div>

                <div className="flex gap-3">
                  <Lock
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <p className="text-sm leading-6 text-[#424751]">
                    Funds must be verified through approved banking partners
                    within 48 hours of an acceptance notification.
                  </p>
                </div>

                <div className="flex gap-3">
                  <FileText
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <p className="text-sm leading-6 text-[#424751]">
                    Inspection contingencies are limited to structural and
                    environmental audits conducted by approved surveyors.
                  </p>
                </div>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) =>
                    setTermsAccepted(event.target.checked)
                  }
                  className="mt-1 h-5 w-5 rounded border-[#737782] text-[#00366c] focus:ring-[#00366c]"
                />

                <span className="text-sm leading-6 text-[#424751]">
                  I have read and agree to the{" "}
                  <button
                    type="button"
                    className="font-bold text-[#00366c] hover:underline"
                  >
                    Institutional Offer Framework
                  </button>{" "}
                  and acknowledge that this submission becomes binding upon
                  acceptance.
                </span>
              </label>
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <section className="rounded-[20px] border border-[#c2c6d2] border-t-4 border-t-[#00366c] bg-white p-5 shadow-lg md:p-6">
              <div className="mb-6">
                <div className="mb-2 flex items-center gap-2">
                  <Sparkles
                    size={17}
                    className="text-[#795900]"
                  />

                  <span className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                    Live analysis
                  </span>
                </div>

                <h2 className="text-xl font-bold text-[#00366c]">
                  Offer Analysis
                </h2>

                <p className="mt-1 text-xs leading-5 text-[#737782]">
                  Indicative analysis based on your offer and the property's
                  current listing price.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-[#424751]">
                      Market Strength
                    </span>

                    <span className="text-sm font-bold text-[#795900]">
                      {marketStrength >= 80
                        ? "High Demand"
                        : marketStrength >= 60
                          ? "Competitive"
                          : "Negotiable"}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-[#e6e8eb]">
                    <div
                      className="h-full rounded-full bg-[#795900] transition-all duration-500"
                      style={{
                        width: `${marketStrength}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="border-t border-[#c2c6d2] pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#424751]">
                      Processing Fee
                    </span>

                    <span className="text-sm font-semibold">
                      —
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-[#737782]">
                    No processing-fee API was provided.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#424751]">
                    Escrow Security
                  </span>

                  <span className="rounded bg-[#0b4d91] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                    Available after transaction
                  </span>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#737782]">
                      Your offer
                    </span>

                    <WalletCards
                      size={16}
                      className="text-[#00366c]"
                    />
                  </div>

                  <p className="mt-1 text-xl font-bold text-[#00366c]">
                    {numericOffer
                      ? formatCurrency(numericOffer)
                      : formatCurrency(0)}
                  </p>

                  {numericOffer > 0 && listingPrice > 0 && (
                    <p className="mt-1 text-xs text-[#737782]">
                      {numericOffer >= listingPrice
                        ? `${Math.round(
                            ((numericOffer - listingPrice) /
                              listingPrice) *
                              100,
                          )}% above listing`
                        : `${Math.round(
                            ((listingPrice - numericOffer) /
                              listingPrice) *
                              100,
                          )}% below listing`}
                    </p>
                  )}
                </div>

                {submitError && (
                  <div className="rounded-xl border border-[#e4b4b4] bg-[#fff5f5] p-3">
                    <p className="text-xs leading-5 text-[#ba1a1a]">
                      {submitError}
                    </p>
                  </div>
                )}

                {paymentReference && (
                  <div className="rounded-xl border border-[#b8d8c0] bg-[#f1fbf3] p-3">
                    <p className="text-xs text-[#424751]">
                      Payment reference
                    </p>

                    <p className="mt-1 break-all text-xs font-bold text-[#238636]">
                      {paymentReference}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  !isValid ||
                  isSubmitting ||
                  submitted
                }
                className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-bold text-white shadow-md transition ${
                  submitted
                    ? "bg-[#238636]"
                    : isValid
                      ? "bg-[#00366c] hover:brightness-110 active:scale-[0.99]"
                      : "cursor-not-allowed bg-[#aeb5bf]"
                }`}
              >
                {submitted ? (
                  <>
                    <CheckCircle2 size={19} />
                    Offer Submitted
                  </>
                ) : isSubmitting ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Processing...
                  </>
                ) : (
                  <>
                    Submit Formal Offer
                    <Send size={18} />
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs text-[#737782]">
                {user
                  ? `Submitting as ${user.first_name} ${user.last_name}`
                  : "Authenticated buyer"}
              </p>

              {/*
               * This button demonstrates the supplied payment endpoint.
               *
               * It is intentionally separate from "Submit Formal Offer"
               * because the backend contract says this endpoint initializes
               * a property purchase payment, not an offer.
               */}
              <button
                type="button"
                onClick={() => void handleInitializePayment()}
                disabled={
                  !property ||
                  !user ||
                  numericOffer <= 0 ||
                  isSubmitting
                }
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#f3f7fb] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <WalletCards size={17} />
                Proceed to Property Payment
              </button>
            </section>

            <div className="flex items-center gap-4 rounded-xl bg-[#eceef1] p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                <ShieldCheck
                  size={23}
                  className="text-[#00366c]"
                />
              </div>

              <div>
                <p className="text-sm font-bold text-[#00366c]">
                  Heritage Secure™
                </p>

                <p className="mt-0.5 text-[11px] leading-4 text-[#424751]">
                  Your transaction is protected with secure transaction
                  handling.
                </p>
              </div>
            </div>
          </aside>
        </form>
      </main>

      {submitted && (
        <div className="fixed inset-x-4 bottom-5 z-[60] mx-auto max-w-md rounded-2xl border border-[#b8d8c0] bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-[#e5f4e9] p-2 text-[#238636]">
              <CheckCircle2 size={20} />
            </div>

            <div className="min-w-0">
              <p className="font-bold text-[#191c1e]">
                Offer submitted successfully
              </p>

              <p className="mt-1 text-xs leading-5 text-[#424751]">
                Your formal offer has been recorded. The property team will
                review your submission and respond within the stated timeframe.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="ml-auto text-xs font-semibold text-[#737782] hover:text-[#191c1e]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
