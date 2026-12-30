import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Gavel,
  Info,
  Landmark,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  src?: string;
  path?: string;
  secure_url?: string;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
};

type InvestmentProperty = {
  id: string;
  property_title?: string;
  total_shares: number;
  price_per_share: string | number;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
};

type UserProfile = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
};

type InvestmentResponse = {
  success?: boolean;
  data?: {
    message?: string;
    investment?: {
      id?: string;
      shares_purchased?: number;
      price_per_share?: string | number;
      total_amount?: number | string;
      shares_remaining?: number;
      status?: string;
      property?: {
        property_title?: string;
        city?: string;
      };
    };
  };
};

type PaymentResponse = {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

type Currency = "USD" | "AED";

const DEFAULTS = {
  propertyName: "Skyview Residences",
  location: "Dubai, UAE",
  address: "Downtown District, Tower B, Level 42",
  pricePerShare: 1000,
  initialShares: 25,
  minShares: 1,
  maxShares: 100,
  step: 1,
  projectedIrr: "12.4%",
  estimatedYield: "6.8%",
  holdPeriod: "3 - 5 Years",
};

const AED_RATE = 3.67;

const getResponseData = (response: unknown): unknown => {
  if (
    response !== null &&
    typeof response === "object" &&
    "data" in response
  ) {
    return (response as { data: unknown }).data;
  }

  return response;
};

const getImageUrl = (image?: PropertyImage) => {
  if (!image) {
    return "";
  }

  return (
    image.url ||
    image.image_url ||
    image.src ||
    image.secure_url ||
    image.path ||
    ""
  );
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);

const formatNaira = (value: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(value);

const formatUsd = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

const formatAed = (value: number) =>
  new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    maximumFractionDigits: 2,
  }).format(value);

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

export default function InvestmentOpportunitiesCheckoutInstitution() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id") ||
    searchParams.get("id") ||
    "";

  const [property, setProperty] = useState<Property | null>(null);
  const [investmentProperty, setInvestmentProperty] =
    useState<InvestmentProperty | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [shares, setShares] = useState(DEFAULTS.initialShares);
  const [currency, setCurrency] = useState<Currency>("USD");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [cancelled, setCancelled] = useState(false);

  const propertyName =
    property?.property_title ||
    searchParams.get("propertyName") ||
    DEFAULTS.propertyName;

  const location =
    [property?.city, property?.state, property?.country]
      .filter(Boolean)
      .join(", ") ||
    searchParams.get("location") ||
    DEFAULTS.location;

  const address =
    property?.address ||
    searchParams.get("address") ||
    DEFAULTS.address;

  const pricePerShare =
    Number(investmentProperty?.price_per_share) ||
    Number(searchParams.get("pricePerShare")) ||
    DEFAULTS.pricePerShare;

  const minShares =
    Number(searchParams.get("minShares")) || DEFAULTS.minShares;

  const maxShares =
    (investmentProperty?.available_shares ??
      Number(searchParams.get("maxShares"))) ||
    DEFAULTS.maxShares;

  const step =
    Number(searchParams.get("step")) || DEFAULTS.step;

  const projectedIrr =
    searchParams.get("projectedIrr") || DEFAULTS.projectedIrr;

  const estimatedYield =
    searchParams.get("yield") || DEFAULTS.estimatedYield;

  const holdPeriod =
    searchParams.get("holdPeriod") || DEFAULTS.holdPeriod;

  const propertyImage = useMemo(
    () => getImageUrl(property?.images?.[0]),
    [property?.images],
  );

  const normalizedShares = Math.min(
    Math.max(shares, minShares),
    Math.max(minShares, maxShares),
  );

  const principalNgn = normalizedShares * pricePerShare;
  const usdValue = principalNgn / 1500;
  const aedValue = usdValue * AED_RATE;

  const calculations = useMemo(
    () => ({
      principalNgn,
      principalUsd: usdValue,
      principalAed: aedValue,
      displayPrincipal:
        currency === "USD" ? usdValue : aedValue,
      totalShares: investmentProperty?.total_shares ?? 0,
      purchasedShares:
        investmentProperty?.purchased_shares ?? 0,
      availableShares:
        investmentProperty?.available_shares ?? 0,
      percentageSold:
        investmentProperty?.percentage_sold ?? 0,
      totalInvestors:
        investmentProperty?.total_investors ?? 0,
    }),
    [
      principalNgn,
      usdValue,
      aedValue,
      currency,
      investmentProperty,
    ],
  );

  useEffect(() => {
    let mounted = true;

    const loadCheckoutData = async () => {
      if (!propertyId) {
        if (mounted) {
          setLoading(false);
          setError(
            "A property ID is required to continue with this investment.",
          );
        }
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [propertyResponse, investmentResponse, userResponse] =
          await Promise.all([
            api<{ success?: boolean; data?: Property }>(
              `/property/${encodeURIComponent(propertyId)}`,
            ),
            api<{
              success?: boolean;
              data?: InvestmentProperty;
            }>(
              `/investment/property/${encodeURIComponent(propertyId)}`,
            ),
            api<{ success?: boolean; data?: UserProfile }>(
              "/user/fetch-user",
            ),
          ]);

        if (!mounted) {
          return;
        }

        const propertyData =
          getResponseData(propertyResponse) as Property;

        const investmentData =
          getResponseData(
            investmentResponse,
          ) as InvestmentProperty;

        const userData =
          getResponseData(userResponse) as UserProfile;

        setProperty(propertyData);
        setInvestmentProperty(investmentData);
        setUser(userData);

        const backendAvailableShares =
          Number(investmentData?.available_shares) ||
          DEFAULTS.maxShares;

        const requestedShares =
          Number(searchParams.get("shares")) ||
          DEFAULTS.initialShares;

        setShares(
          Math.min(
            Math.max(requestedShares, minShares),
            Math.max(minShares, backendAvailableShares),
          ),
        );
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        setError(
          getErrorMessage(
            requestError,
            "Unable to load the investment details. Please try again.",
          ),
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadCheckoutData();

    return () => {
      mounted = false;
    };
  }, [propertyId, searchParams, minShares]);

  const handleSharesChange = (value: number) => {
    const safeMax = Math.max(minShares, maxShares);

    const nextValue = Math.min(
      Math.max(value, minShares),
      safeMax,
    );

    setShares(nextValue);
    setError("");
    setSuccessMessage("");
  };

  const handleConfirm = async () => {
    if (!propertyId) {
      setError("Property information is missing.");
      return;
    }

    if (!acceptedTerms) {
      setError(
        "Please accept the investment terms and conditions before continuing.",
      );
      return;
    }

    if (
      normalizedShares < minShares ||
      normalizedShares > maxShares
    ) {
      setError(
        `Please select between ${minShares} and ${maxShares} shares.`,
      );
      return;
    }

    if (submitting) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccessMessage("");

      const investmentResponse =
        await api<InvestmentResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              shares: normalizedShares,
            }),
          },
        );

      const investmentData =
        getResponseData(investmentResponse) as InvestmentResponse["data"];

      const investment = investmentData?.investment;

      const totalAmount = Number(
        investment?.total_amount,
      );

      if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
        throw new Error(
          "The investment was created, but the backend did not return a valid payment amount.",
        );
      }

      const callbackUrl =
        `${window.location.origin}/payment`;

      const paymentResponse =
        await api<PaymentResponse>(
          "/payment/initialize-payment",
          {
            method: "POST",
            body: JSON.stringify({
              amount: totalAmount,
              type: "property_purchase",
              property_id: propertyId,
              currency: "NGN",
              callback_url: callbackUrl,
            }),
          },
        );

      const paymentData =
        getResponseData(paymentResponse) as PaymentResponse;

      if (!paymentData.authorization_url) {
        throw new Error(
          "Payment initialization succeeded, but no Paystack authorization URL was returned.",
        );
      }

      if (paymentData.reference) {
        sessionStorage.setItem(
          "domyheritage_payment_reference",
          paymentData.reference,
        );
      }

      sessionStorage.setItem(
        "domyheritage_investment_checkout",
        JSON.stringify({
          propertyId,
          propertyName,
          location,
          address,
          shares: normalizedShares,
          pricePerShare,
          totalAmount,
          investmentId: investment?.id || null,
          paymentReference:
            paymentData.reference || null,
          userId: user?.id || null,
        }),
      );

      window.location.assign(
        paymentData.authorization_url,
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to initialize your investment payment. Please try again.",
        ),
      );
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    setCancelled(true);

    window.setTimeout(() => {
      navigate("/investment-opportunities");
    }, 150);
  };

  const handleTerms = (
    document: "investment-terms" | "legal-disclosure",
  ) => {
    navigate("/help", {
      state: {
        document,
        propertyId,
        propertyName,
      },
    });
  };

  if (cancelled) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:opacity-75"
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#00366c]/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#00366c]">
            <Landmark size={14} />
            Institutional Investment
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
            Complete Your Investment
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Review your property allocation, confirm the number of
            shares, and continue securely to payment.
          </p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <Info
              size={18}
              className="mt-0.5 shrink-0"
            />
            <div className="flex-1">{error}</div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={18} />
            {successMessage}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="h-[500px] animate-pulse rounded-[20px] bg-white shadow-sm" />
            <div className="h-[500px] animate-pulse rounded-[20px] bg-white shadow-sm" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <section className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
              <div className="relative h-64 overflow-hidden bg-gradient-to-br from-[#00366c] to-[#0b4d91] sm:h-72">
                {propertyImage ? (
                  <img
                    src={propertyImage}
                    alt={propertyName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Building2
                      size={72}
                      strokeWidth={1.2}
                      className="text-white/70"
                    />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
                    {property?.is_verified && (
                      <ShieldCheck size={14} />
                    )}
                    {property?.property_category ||
                      property?.property_type ||
                      "Investment Property"}
                  </div>

                  <h2 className="text-2xl font-bold">
                    {propertyName}
                  </h2>

                  <div className="mt-2 flex items-center gap-2 text-sm text-white/90">
                    <MapPin size={16} />
                    {location}
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <TrendingUp size={15} />
                      Projected IRR
                    </div>
                    <p className="text-lg font-bold text-[#00366c]">
                      {projectedIrr}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <Landmark size={15} />
                      Estimated Yield
                    </div>
                    <p className="text-lg font-bold text-[#00366c]">
                      {estimatedYield}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <CalendarDays size={15} />
                      Hold Period
                    </div>
                    <p className="text-lg font-bold text-[#00366c]">
                      {holdPeriod}
                    </p>
                  </div>
                </div>

                <div className="mt-7 rounded-2xl border border-slate-200 p-5">
                  <div className="mb-5 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-[#00366c]">
                        Your Allocation
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Select the number of shares you want to
                        purchase.
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-2xl font-bold text-[#00366c]">
                        {formatNumber(normalizedShares)}
                      </p>
                      <p className="text-xs text-slate-500">
                        shares
                      </p>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={minShares}
                    max={Math.max(minShares, maxShares)}
                    step={step}
                    value={normalizedShares}
                    onChange={(event) =>
                      handleSharesChange(
                        Number(event.target.value),
                      )
                    }
                    disabled={submitting}
                    className="w-full accent-[#00366c]"
                  />

                  <div className="mt-3 flex justify-between text-xs text-slate-500">
                    <span>
                      Min: {formatNumber(minShares)}
                    </span>
                    <span>
                      Available: {formatNumber(maxShares)}
                    </span>
                  </div>

                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={
                        submitting ||
                        normalizedShares <= minShares
                      }
                      onClick={() =>
                        handleSharesChange(
                          normalizedShares - step,
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#00366c] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      −
                    </button>

                    <div className="min-w-28 rounded-xl border border-slate-200 px-4 py-2 text-center">
                      <span className="text-sm font-bold">
                        {formatNumber(normalizedShares)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={
                        submitting ||
                        normalizedShares >= maxShares
                      }
                      onClick={() =>
                        handleSharesChange(
                          normalizedShares + step,
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#00366c] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">
                      Price / Share
                    </p>
                    <p className="mt-1 font-bold text-[#00366c]">
                      {formatNaira(pricePerShare)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">
                      Purchased
                    </p>
                    <p className="mt-1 font-bold text-[#00366c]">
                      {formatNumber(
                        calculations.purchasedShares,
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">
                      Investors
                    </p>
                    <p className="mt-1 font-bold text-[#00366c]">
                      {formatNumber(
                        calculations.totalInvestors,
                      )}
                    </p>
                  </div>
                </div>

                {investmentProperty && (
                  <div className="mt-5 rounded-2xl bg-[#00366c]/5 p-4">
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-600">
                        Property allocation sold
                      </span>
                      <span className="font-bold text-[#00366c]">
                        {formatNumber(
                          investmentProperty.percentage_sold,
                        )}
                        %
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[#00366c]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              investmentProperty.percentage_sold,
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="h-fit rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:sticky lg:top-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#00366c]">
                    Order Summary
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review your investment before payment.
                  </p>
                </div>

                <div className="flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCurrency("USD")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      currency === "USD"
                        ? "bg-white text-[#00366c] shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    USD
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrency("AED")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      currency === "AED"
                        ? "bg-white text-[#00366c] shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    AED
                  </button>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Property
                  </span>
                  <span className="max-w-[60%] text-right text-sm font-semibold text-slate-900">
                    {propertyName}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Shares
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatNumber(normalizedShares)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Price per share
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatNaira(pricePerShare)}
                  </span>
                </div>

                <div className="my-4 border-t border-slate-200" />

                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-600">
                      Investment amount
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Paystack payment will be processed in NGN.
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-bold text-[#00366c]">
                      {currency === "USD"
                        ? formatUsd(
                            calculations.principalUsd,
                          )
                        : formatAed(
                            calculations.principalAed,
                          )}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-400">
                      {formatNaira(
                        calculations.principalNgn,
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-[#00366c]/10 bg-[#00366c]/5 p-4">
                <div className="flex gap-3">
                  <Info
                    size={18}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#00366c]">
                      Secure payment
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Your payment is initialized through the
                      DomyHeritage payment service and processed
                      securely by Paystack.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-slate-200 p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) =>
                      setAcceptedTerms(
                        event.target.checked,
                      )
                    }
                    disabled={submitting}
                    className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#00366c]"
                  />

                  <span className="text-sm leading-6 text-slate-600">
                    I have reviewed and agree to the applicable
                    investment terms and legal disclosures.
                  </span>
                </label>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() =>
                      handleTerms("investment-terms")
                    }
                    className="inline-flex items-center gap-2 text-left text-xs font-bold text-[#00366c] hover:underline"
                  >
                    <FileText size={14} />
                    Investment Terms
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleTerms("legal-disclosure")
                    }
                    className="inline-flex items-center gap-2 text-left text-xs font-bold text-[#00366c] hover:underline"
                  >
                    <Gavel size={14} />
                    Legal Disclosure
                  </button>
                </div>
              </div>

              {user && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-sm font-bold text-white">
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={`${user.first_name || ""} ${
                          user.last_name || ""
                        }`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      (
                        user.first_name?.[0] ||
                        user.email?.[0] ||
                        "U"
                      ).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {[
                        user.first_name,
                        user.last_name,
                      ]
                        .filter(Boolean)
                        .join(" ") ||
                        "Investment Account"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user.email || "Authenticated user"}
                    </p>
                  </div>

                  {user.is_verified && (
                    <CheckCircle2
                      size={18}
                      className="ml-auto shrink-0 text-emerald-600"
                    />
                  )}
                </div>
              )}

              <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
                <LockKeyhole size={15} />
                Secure transaction processing
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={
                  submitting ||
                  loading ||
                  !acceptedTerms ||
                  !propertyId
                }
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00366c] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Preparing Payment...
                  </>
                ) : (
                  <>
                    Confirm & Continue to Payment
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCancel}
                disabled={submitting}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={17} />
                Cancel Investment
              </button>

              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <ShieldCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-[#00366c]"
                />

                <p className="text-xs leading-5 text-slate-500">
                  By continuing, your selected shares will be
                  submitted to the investment service. Payment is
                  initialized in NGN and successful Paystack
                  payments are verified by the backend and moved
                  into escrow.
                </p>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
