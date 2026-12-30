import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CircleHelp,
  FileCheck2,
  Info,
  Landmark,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: {
    id?: string;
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
}

interface InvestmentPropertyResponse {
  success?: boolean;
  data?: {
    id?: string;
    property_title?: string;
    total_shares?: number;
    price_per_share?: string | number;
    purchased_shares?: number;
    available_shares?: number;
    total_investors?: number;
    percentage_sold?: number;
  };
}

interface InvestmentResponse {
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
}

interface PaymentInitializationResponse {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
}

interface PaymentVerificationResponse {
  message?: string;
  status?: string;
  reference?: string;
  amount?: string | number;
}

interface UserResponse {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    status?: string;
    is_verified?: boolean;
    kyc_status?: string;
    avatar?: string | null;
  };
}

const formatCurrency = (
  value: number,
  currency = "NGN",
) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const toNumber = (value: string | number | undefined | null) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function InvestmentOpportunitiesCheckoutTwo() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const propertyId = searchParams.get("propertyId");
  const reference = searchParams.get("reference");

  const [property, setProperty] = useState<
    PropertyResponse["data"] | null
  >(null);

  const [investmentProperty, setInvestmentProperty] = useState<
    InvestmentPropertyResponse["data"] | null
  >(null);

  const [user, setUser] = useState<UserResponse["data"] | null>(null);

  const [shares, setShares] = useState(10);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const propertyName =
    property?.property_title ||
    investmentProperty?.property_title ||
    "Investment Property";

  const location = [
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const currency =
    property?.currency?.toUpperCase() === "NGN"
      ? "NGN"
      : "NGN";

  const pricePerShare = toNumber(
    investmentProperty?.price_per_share,
  );

  const availableShares = Math.max(
    0,
    investmentProperty?.available_shares ?? 0,
  );

  const minimumShares = Math.min(
    10,
    availableShares || 10,
  );

  const maximumShares = Math.max(
    minimumShares,
    Math.min(500, availableShares || 500),
  );

  const calculations = useMemo(() => {
    const principal = shares * pricePerShare;

    return {
      principal,
      total: principal,
    };
  }, [shares, pricePerShare]);

  const propertyImage =
    property?.images?.find(
      (image) =>
        image.url ||
        image.image_url ||
        image.secure_url,
    );

  const imageUrl =
    propertyImage?.url ||
    propertyImage?.image_url ||
    propertyImage?.secure_url ||
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80";

  const loadData = async () => {
    if (!propertyId) {
      setError(
        "No property was selected. Please return to the property and try again.",
      );
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");

    const [propertyResult, investmentResult, userResult] =
      await Promise.allSettled([
        api<PropertyResponse>(
          `/property/${encodeURIComponent(propertyId)}`,
        ),
        api<InvestmentPropertyResponse>(
          `/investment/property/${encodeURIComponent(propertyId)}`,
        ),
        api<UserResponse>("/user/fetch-user"),
      ]);

    if (propertyResult.status === "fulfilled") {
      setProperty(propertyResult.value.data || null);
    }

    if (investmentResult.status === "fulfilled") {
      const investmentData =
        investmentResult.value.data || null;

      setInvestmentProperty(investmentData);

      if (investmentData?.available_shares) {
        const available = investmentData.available_shares;

        setShares(
          Math.min(
            Math.max(10, available),
            Math.min(50, available),
          ),
        );
      }
    }

    if (userResult.status === "fulfilled") {
      setUser(userResult.value.data || null);
    }

    const failedResults = [
      propertyResult,
      investmentResult,
    ].filter(
      (result) => result.status === "rejected",
    );

    if (failedResults.length === 2) {
      setError(
        "Unable to load the property investment details. Please try again.",
      );
    } else if (investmentResult.status === "rejected") {
      setError(
        "Unable to load the investment details for this property.",
      );
    }

    setIsLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [propertyId]);

  useEffect(() => {
    if (!reference) {
      return;
    }

    const verifyPayment = async () => {
      setIsVerifying(true);
      setError("");
      setSuccessMessage("");

      try {
        const response =
          await api<PaymentVerificationResponse>(
            `/payment/verify/${encodeURIComponent(reference)}`,
          );

        if (response.status === "in_escrow") {
          setSuccessMessage(
            "Payment verified successfully. Your funds are now held in escrow.",
          );
        } else {
          setSuccessMessage(
            response.message ||
              "Payment verification completed.",
          );
        }
      } catch (verificationError) {
        setError(
          verificationError instanceof Error
            ? verificationError.message
            : "Unable to verify the payment.",
        );
      } finally {
        setIsVerifying(false);
      }
    };

    void verifyPayment();
  }, [reference]);

  const handleSharesChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const nextShares = Number(event.target.value);

    setShares(
      Math.min(
        Math.max(nextShares, minimumShares),
        maximumShares,
      ),
    );
  };

  const handleConfirm = async () => {
    if (!propertyId) {
      setError(
        "No property was selected. Please return to the property and try again.",
      );
      return;
    }

    if (!investmentProperty) {
      setError(
        "Investment details are not available yet.",
      );
      return;
    }

    if (pricePerShare <= 0) {
      setError(
        "The property does not have a valid price per share.",
      );
      return;
    }

    if (shares <= 0) {
      setError(
        "Please select at least one investment share.",
      );
      return;
    }

    if (
      availableShares > 0 &&
      shares > availableShares
    ) {
      setError(
        `Only ${availableShares} shares are currently available.`,
      );
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccessMessage("");

    try {
      const investmentResponse =
        await api<InvestmentResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              shares,
            }),
          },
        );

      const createdInvestment =
        investmentResponse.data?.investment;

      const amount =
        toNumber(createdInvestment?.total_amount) ||
        calculations.total;

      if (amount <= 0) {
        throw new Error(
          "The investment amount returned by the server is invalid.",
        );
      }

      const callbackUrl =
        `${window.location.origin}/payment/callback` +
        `?propertyId=${encodeURIComponent(propertyId)}`;

      const paymentResponse =
        await api<PaymentInitializationResponse>(
          "/payment/initialize-payment",
          {
            method: "POST",
            body: JSON.stringify({
              amount,
              type: "property_purchase",
              property_id: propertyId,
              currency: "NGN",
              callback_url: callbackUrl,
            }),
          },
        );

      if (!paymentResponse.authorization_url) {
        throw new Error(
          "Payment initialization did not return an authorization URL.",
        );
      }

      localStorage.setItem(
        "domyheritage_pending_investment",
        JSON.stringify({
          propertyId,
          propertyName,
          location,
          shares,
          pricePerShare,
          principal: amount,
          currency: "NGN",
          investmentId: createdInvestment?.id || null,
          reference:
            paymentResponse.reference || null,
          userId: user?.id || null,
        }),
      );

      window.location.href =
        paymentResponse.authorization_url;
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to prepare your investment payment.",
      );
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#d5e3ff] border-t-[#00366c]" />
          <p className="mt-4 text-sm font-semibold text-[#00366c]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      {/* Transaction Header */}
      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-5 md:px-12">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Go back"
              onClick={() => navigate(-1)}
              className="rounded-full p-2 text-[#424751] transition hover:bg-[#f2f4f7] md:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] text-white">
              <Building2 className="h-5 w-5" />
            </div>

            <div>
              <p className="text-sm font-bold tracking-tight text-[#00366c]">
                DomyHeritage
              </p>

              <p className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-[#737782] sm:block">
                Investment Checkout
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-[#c2c6d2] bg-[#f7f9fc] px-3 py-1.5 text-xs font-semibold text-[#424751] sm:flex">
              <Lock className="h-3.5 w-3.5 text-[#00366c]" />
              Secure transaction
            </div>

            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-xs font-bold text-white">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                `${user?.first_name?.[0] || "D"}${
                  user?.last_name?.[0] || "H"
                }`
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-10 md:flex-row md:px-12 md:py-12">
        {/* Back button */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute left-5 top-3 hidden items-center gap-1.5 text-sm font-semibold text-[#00366c] transition hover:underline md:left-12 md:flex"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Property
        </button>

        <section className="mt-4 flex min-w-0 flex-1 flex-col gap-6 md:mt-6">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#d5e3ff] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#004689]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Investment checkout
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
              Confirm Allocation
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
              Review your fractional ownership allocation and
              investment costs before continuing to secure your
              position.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700"
            >
              {successMessage}
            </div>
          )}

          {isVerifying && (
            <div className="rounded-xl border border-[#d5e3ff] bg-[#eef4ff] p-4 text-sm font-medium text-[#00366c]">
              Verifying your payment...
            </div>
          )}

          {/* Property snapshot */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#e0e3e6]">
                <img
                  src={imageUrl}
                  alt={`${propertyName} property`}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#00366c]">
                  {location || "Property Location"}
                </p>

                <h2 className="truncate text-xl font-semibold leading-tight text-[#191c1e]">
                  {propertyName}
                </h2>

                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#424751]">
                  {property?.property_type && (
                    <span>
                      Type:{" "}
                      <strong className="text-[#191c1e]">
                        {property.property_type}
                      </strong>
                    </span>
                  )}

                  {investmentProperty?.percentage_sold !==
                    undefined && (
                    <span>
                      Sold:{" "}
                      <strong className="text-[#191c1e]">
                        {investmentProperty.percentage_sold}%
                      </strong>
                    </span>
                  )}

                  {investmentProperty?.total_investors !==
                    undefined && (
                    <span>
                      Investors:{" "}
                      <strong className="text-[#191c1e]">
                        {investmentProperty.total_investors}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Allocation */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-6">
            <div className="absolute left-0 top-0 h-full w-1 bg-[#00366c]" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[#00366c]">
                  Allocation Size
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Choose the number of fractional shares.
                </p>
              </div>

              <div className="hidden rounded-full bg-[#f2f4f7] px-3 py-1.5 text-xs font-semibold text-[#424751] sm:block">
                {formatCurrency(pricePerShare, currency)} / share
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Shares Selected
                </p>

                <p className="mt-1 text-3xl font-bold text-[#191c1e]">
                  {shares}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Total Value
                </p>

                <p className="mt-1 text-3xl font-bold text-[#00366c]">
                  {formatCurrency(
                    calculations.principal,
                    currency,
                  )}
                </p>
              </div>
            </div>

            <div className="mt-7 px-1">
              <input
                aria-label="Number of investment shares"
                type="range"
                min={minimumShares}
                max={maximumShares}
                step="1"
                value={shares}
                onChange={handleSharesChange}
                disabled={availableShares <= 0}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#e0e3e6] accent-[#00366c] disabled:cursor-not-allowed"
              />

              <div className="mt-2 flex justify-between text-xs font-medium text-[#737782]">
                <span>
                  {minimumShares} Shares (Min)
                </span>

                <span>
                  {maximumShares} Shares (Max)
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-[#e0e3e6] bg-[#f2f4f7] p-4">
              <span className="text-sm text-[#424751]">
                Price per Share
              </span>

              <span className="font-semibold text-[#191c1e]">
                {formatCurrency(
                  pricePerShare,
                  currency,
                )}
              </span>
            </div>

            {availableShares > 0 && (
              <p className="mt-3 text-xs text-[#737782]">
                {availableShares} shares currently available.
              </p>
            )}
          </div>

          {/* Investment information */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-6">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[#00366c]" />

              <h2 className="text-xl font-semibold text-[#00366c]">
                Investment Information
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Total Shares
                </p>

                <p className="mt-1 text-lg font-bold text-[#191c1e]">
                  {investmentProperty?.total_shares ?? 0}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Purchased
                </p>

                <p className="mt-1 text-lg font-bold text-[#191c1e]">
                  {investmentProperty?.purchased_shares ?? 0}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Available
                </p>

                <p className="mt-1 text-lg font-bold text-[#00366c]">
                  {investmentProperty?.available_shares ?? 0}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Investors
                </p>

                <p className="mt-1 text-lg font-bold text-[#191c1e]">
                  {investmentProperty?.total_investors ?? 0}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right column */}
        <aside className="w-full shrink-0 md:w-[400px] md:pt-6">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:sticky md:top-24 md:p-6">
            <div className="mb-5 border-b border-[#e0e3e6] pb-4">
              <h2 className="text-xl font-semibold text-[#00366c]">
                Order Summary
              </h2>

              <p className="mt-1 text-xs text-[#737782]">
                Your investment amount
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-[#424751]">
                  Investment Principal
                </span>

                <span className="text-sm font-semibold text-[#191c1e]">
                  {formatCurrency(
                    calculations.principal,
                    currency,
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 text-sm text-[#424751]">
                  <span>Shares</span>
                  <CircleHelp className="h-3.5 w-3.5 text-[#737782]" />
                </div>

                <span className="text-sm font-semibold text-[#191c1e]">
                  {shares}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 text-sm text-[#424751]">
                  <span>Price / Share</span>
                  <Landmark className="h-3.5 w-3.5 text-[#737782]" />
                </div>

                <span className="text-sm font-semibold text-[#191c1e]">
                  {formatCurrency(
                    pricePerShare,
                    currency,
                  )}
                </span>
              </div>
            </div>

            <div className="my-5 border-t border-[#e0e3e6] pt-5">
              <div className="flex items-end justify-between gap-4">
                <span className="text-lg font-semibold text-[#191c1e]">
                  Total Due
                </span>

                <span className="text-2xl font-bold text-[#00366c]">
                  {formatCurrency(
                    calculations.total,
                    currency,
                  )}
                </span>
              </div>
            </div>

            {/* Security assurances */}
            <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-3">
              <div className="grid grid-cols-2 divide-x divide-[#c2c6d2]">
                <div className="flex items-center justify-center gap-1.5 px-2 text-center">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-[#795900]" />

                  <span className="text-[11px] font-semibold text-[#424751]">
                    Verified Investment
                  </span>
                </div>

                <div className="flex items-center justify-center gap-1.5 px-2 text-center">
                  <Lock className="h-4 w-4 shrink-0 text-[#795900]" />

                  <span className="text-[11px] font-semibold text-[#424751]">
                    Secure Escrow
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={
                isSubmitting ||
                isVerifying ||
                !propertyId ||
                !investmentProperty ||
                pricePerShare <= 0 ||
                availableShares <= 0
              }
              onClick={handleConfirm}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-4 text-sm font-bold text-white shadow-[0_10px_20px_rgba(11,77,145,0.12)] transition hover:bg-[#0b4d91] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle2 className="h-5 w-5" />

              {isSubmitting
                ? "Preparing Payment..."
                : "Confirm Allocation"}
            </button>

            <p className="mt-3 px-2 text-center text-xs leading-5 text-[#737782]">
              By confirming, you acknowledge the investment
              terms and agree to the applicable offering
              memorandum, escrow terms, and DomyHeritage terms
              of service.
            </p>
          </div>
        </aside>
      </main>

      {/* Simplified transactional footer */}
      <footer className="border-t border-[#c2c6d2] bg-[#eceef1]">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-3 px-5 py-6 text-center sm:flex-row sm:px-12 sm:text-left">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#00366c]" />

            <span className="text-sm font-bold text-[#00366c]">
              DomyHeritage
            </span>
          </div>

          <span className="text-xs text-[#737782]">
            Secure digital property investment platform
          </span>

          <div className="flex items-center gap-4 text-xs text-[#424751]">
            <button
              type="button"
              onClick={() => navigate("/help")}
              className="underline transition hover:text-[#00366c]"
            >
              Support
            </button>

            <button
              type="button"
              onClick={() => navigate("/security")}
              className="underline transition hover:text-[#00366c]"
            >
              Security
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
