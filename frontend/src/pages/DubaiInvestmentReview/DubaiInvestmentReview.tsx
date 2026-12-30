import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  Image as ImageIcon,
  LockKeyhole,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  WalletCards,
} from "lucide-react";
import { api } from "../../services/api";

const MIN_INVESTMENT = 500_000;
const MAX_INVESTMENT = 10_000_000;
const DLD_RATE = 0.04;
const TRUSTEE_FEE = 4_200;

interface PropertyImage {
  url?: string;
  image_url?: string;
  src?: string;
}

interface Property {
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
  created_at?: string;
}

interface InvestmentDetails {
  id: string;
  property_title?: string;
  total_shares: number;
  price_per_share: string | number;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
}

interface InvestmentResponse {
  message?: string;
  investment?: {
    id: string;
    shares_purchased: number;
    price_per_share: string | number;
    total_amount: number;
    shares_remaining: number;
    status: string;
    property?: {
      property_title?: string;
      city?: string;
    };
  };
}

interface LocationState {
  propertyId?: string;
  id?: string;
  property?: Property;
}

const fallbackGallery = [
  {
    src: "https://lh3.googleusercontent.com/aida-public/AB6AXuDd2sVlDGEH3quAyiYmmNxxhJVLv2ODBUb2Dztp-1As49tnBgSazdmk9uvh4wX9xzWGU7tXHoFirN-ihI5Dc8TiUsrN1jsxCG3snctd2YoYDOI-XoFMBnTE9b1m6RksQ_VGytX3dPG7DY2bQ5UnT8m77j4GLpws5lLhrp4rb5H0Tc7MBMcWQDFliggn9DbQPB4oCqX3hk7nzDodprORsFiIJy5UphJs_CyMTSH2WA794yj56-CI11_4",
    alt: "Luxury Dubai residence interior overlooking the Burj Khalifa",
  },
  {
    src: "https://lh3.googleusercontent.com/aida-public/AB6AXuA3tmgLgtUlsDf9RmDfm9TzExlxapuRqnkfwJEL5Twfb0iwYFCXZBYzc6__02UdBH6_i4auErgIMQ_QWJOAoBs-wtcarzk84Lr6vjXsfJhrZL2k_k7ZrlwD-EzeNhNkKW6hPWG4xpO9iweMczKZQ8O97nz28rnm2ixclJt1lYjbAlul-EPTbaIfod7Bl1MU9plF7N9eMsyY9cRVGGqQO9Kw5t-6TftE9WbC0cgGVKLYWBjbC6NYqOHy",
    alt: "Luxury balcony overlooking the Dubai skyline",
  },
  {
    src: "https://lh3.googleusercontent.com/aida-public/AB6AXuDdja4ocrDR3Qq1-jZZyM4_zRB8JbuJiTNuHYV_WtIV_V5DQ6rxOxSoYrrrMsmX2cSbFtgawh-3hWtQeMW6SI4cBrzhTjwT-8db5a38BwvuXzrm998gA4mNPpO2vPMDigRDH0itO9Yg7TNJMJxLkHTtK9AwID4JL_dYPSwrFclIb_UFT0PPkQjAz4TqJDILILhOHXNSf13alcdWTwqv7ZKjjRwaupzUcPNosDycqqwKu6C5VFrCxhtZXU",
    alt: "Infinity pool at a luxury Dubai residence",
  },
];

const formatAED = (value: number) =>
  `AED ${value.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;

const formatInputValue = (value: number) =>
  value.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });

const getImageUrl = (image: PropertyImage) =>
  image.url || image.image_url || image.src || "";

const getNumericPrice = (price: string | number | undefined) => {
  if (typeof price === "number") {
    return price;
  }

  if (typeof price === "string") {
    const parsed = Number(price.replace(/[^\d.]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

export default function DubaiInvestmentReview() {
  const navigate = useNavigate();
  const location = useLocation();

  const locationState = (location.state || {}) as LocationState;

  const propertyId =
    locationState.propertyId ||
    locationState.id ||
    locationState.property?.id ||
    "";

  const [property, setProperty] = useState<Property | null>(
    locationState.property || null,
  );
  const [investmentDetails, setInvestmentDetails] =
    useState<InvestmentDetails | null>(null);
  const [amount, setAmount] = useState(MIN_INVESTMENT);
  const [fundingAcknowledged, setFundingAcknowledged] = useState(true);
  const [sourceOfFundsConfirmed, setSourceOfFundsConfirmed] = useState(true);
  const [loading, setLoading] = useState(Boolean(propertyId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!propertyId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError("");

      try {
        const [propertyResponse, investmentResponse] = await Promise.all([
          api<ApiEnvelope<Property>>(`/property/${propertyId}`),
          api<ApiEnvelope<InvestmentDetails>>(
            `/investment/property/${propertyId}`,
          ),
        ]);

        if (cancelled) {
          return;
        }

        const nextProperty = propertyResponse.data || null;
        const nextInvestment = investmentResponse.data || null;

        setProperty(nextProperty);
        setInvestmentDetails(nextInvestment);

        const propertyPrice = getNumericPrice(nextProperty?.price);
        const sharePrice = Number(nextInvestment?.price_per_share || 0);

        const initialAmount =
          propertyPrice > 0
            ? propertyPrice
            : sharePrice > 0
              ? sharePrice
              : MIN_INVESTMENT;

        setAmount(
          Math.min(
            MAX_INVESTMENT,
            Math.max(MIN_INVESTMENT, initialAmount),
          ),
        );
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the investment details.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const propertyPrice = useMemo(
    () => getNumericPrice(property?.price),
    [property?.price],
  );

  const sharePrice = useMemo(
    () => Number(investmentDetails?.price_per_share || 0),
    [investmentDetails?.price_per_share],
  );

  const investmentAmount = useMemo(
    () =>
      Math.min(
        MAX_INVESTMENT,
        Math.max(MIN_INVESTMENT, amount),
      ),
    [amount],
  );

  const shares = useMemo(() => {
    if (sharePrice <= 0) {
      return 0;
    }

    return Math.floor(investmentAmount / sharePrice);
  }, [investmentAmount, sharePrice]);

  const actualInvestmentAmount = useMemo(
    () => (sharePrice > 0 && shares > 0 ? shares * sharePrice : investmentAmount),
    [investmentAmount, sharePrice, shares],
  );

  const dldFee = useMemo(
    () => actualInvestmentAmount * DLD_RATE,
    [actualInvestmentAmount],
  );

  const totalPayable = useMemo(
    () => actualInvestmentAmount + dldFee + TRUSTEE_FEE,
    [actualInvestmentAmount, dldFee],
  );

  const availableShares = investmentDetails?.available_shares ?? 0;

  const canConfirm =
    fundingAcknowledged &&
    sourceOfFundsConfirmed &&
    !submitting &&
    Boolean(propertyId) &&
    (sharePrice <= 0 || shares > 0) &&
    (sharePrice <= 0 || shares <= availableShares);

  const title =
    property?.property_title || "Burj Residence IV - Platinum Tier";

  const city = property?.city || "Downtown Dubai";

  const locationText = [
    property?.address,
    city,
    property?.state,
    property?.country || "United Arab Emirates",
  ]
    .filter(Boolean)
    .join(", ");

  const gallery = useMemo(() => {
    const backendImages =
      property?.images
        ?.map((image) => ({
          src: getImageUrl(image),
          alt: title,
        }))
        .filter((image) => image.src) || [];

    return backendImages.length > 0 ? backendImages : fallbackGallery;
  }, [property?.images, title]);

  const handleAmountInput = (value: string) => {
    const numericValue = Number(value.replace(/[^\d]/g, ""));

    if (!Number.isFinite(numericValue)) {
      return;
    }

    setAmount(
      Math.min(
        MAX_INVESTMENT,
        Math.max(MIN_INVESTMENT, numericValue),
      ),
    );
  };

  const handleConfirmInvestment = async () => {
    if (!canConfirm) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      if (sharePrice > 0) {
        const response = await api<ApiEnvelope<InvestmentResponse>>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              shares,
            }),
          },
        );

        const createdInvestment = response.data?.investment;

        navigate("/investment-opportunities-checkout", {
          state: {
            propertyId,
            investmentId: createdInvestment?.id,
            propertyName: title,
            propertyLocation: locationText,
            amount: actualInvestmentAmount,
            shares,
            pricePerShare: sharePrice,
            dldFee,
            trusteeFee: TRUSTEE_FEE,
            totalPayable,
            investment: createdInvestment,
          },
        });

        return;
      }

      navigate("/investment-opportunities-checkout", {
        state: {
          propertyId,
          propertyName: title,
          propertyLocation: locationText,
          amount: actualInvestmentAmount,
          dldFee,
          trusteeFee: TRUSTEE_FEE,
          totalPayable,
        },
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create the investment.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />
          <p className="text-sm font-medium text-slate-600">
            Preparing for DomyHeritage
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link
            to="/explore-properties"
            className="transition hover:text-[#00366c]"
          >
            Explore Properties
          </Link>
          <ChevronRight className="h-4 w-4" />
          <Link
            to="/investment-opportunities"
            className="transition hover:text-[#00366c]"
          >
            Investment Opportunities
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-medium text-slate-800">
            Investment Review
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition hover:text-[#00366c]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="grid gap-8 lg:grid-cols-[1.45fr_0.9fr]">
          <div>
            <div className="grid min-h-[430px] grid-cols-4 grid-rows-2 gap-3 overflow-hidden rounded-[20px]">
              <div className="relative col-span-3 row-span-2 overflow-hidden">
                <img
                  src={gallery[0]?.src}
                  alt={gallery[0]?.alt || title}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="overflow-hidden">
                <img
                  src={gallery[1]?.src || gallery[0]?.src}
                  alt={gallery[1]?.alt || title}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="relative overflow-hidden">
                <img
                  src={gallery[2]?.src || gallery[0]?.src}
                  alt={gallery[2]?.alt || title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/60 to-transparent p-4">
                  <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-900">
                    +12 Photos
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {property?.is_verified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified Property
                  </span>
                )}

                <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                  {property?.property_category || "Platinum Tier"}
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {title}
              </h1>

              <div className="mt-3 flex items-center gap-2 text-slate-500">
                <MapPin className="h-4 w-4" />
                <span>{locationText || "Downtown Dubai, United Arab Emirates"}</span>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Annual Yield
                  </p>
                  <p className="mt-2 text-xl font-bold">7.2%</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Appreciation
                  </p>
                  <p className="mt-2 text-xl font-bold text-emerald-600">
                    +4.5%
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Occupancy
                  </p>
                  <p className="mt-2 text-xl font-bold">94%</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Asset Class
                  </p>
                  <p className="mt-2 text-xl font-bold">Class A</p>
                </div>
              </div>

              <div className="mt-8 rounded-[20px] border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-[#00366c]/10 p-2.5 text-[#00366c]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-bold">Investment Thesis</h2>
                    <p className="text-sm text-slate-500">
                      Institutional-grade opportunity in a prime Dubai market.
                    </p>
                  </div>
                </div>

                <p className="mt-5 leading-7 text-slate-600">
                  {property?.property_description ||
                    "A premium real-estate opportunity positioned for long-term capital appreciation and recurring rental income in one of Dubai's most established investment districts."}
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    "Prime location with strong rental demand",
                    "Institutional-grade asset positioning",
                    "Diversified long-term wealth opportunity",
                    "Professional property management structure",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 rounded-[20px] border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-[#00366c]/10 p-2.5 text-[#00366c]">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-bold">Institutional Security</h2>
                    <p className="text-sm text-slate-500">
                      Structured ownership and property verification.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Deed Reference
                    </p>
                    <p className="mt-1 font-semibold">
                      {property?.id || "Verified property record"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Verification
                    </p>
                    <p className="mt-1 font-semibold">
                      {property?.is_verified ? "Verified" : "Under review"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <aside>
            <div className="sticky top-6 rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    Starting price
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {propertyPrice > 0
                      ? formatAED(propertyPrice)
                      : "AED 2,450,000"}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>

              {investmentDetails && (
                <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Available shares</span>
                    <span className="font-bold">
                      {availableShares.toLocaleString()}
                    </span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#00366c]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, investmentDetails.percentage_sold || 0),
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-xs text-slate-500">
                    <span>
                      {investmentDetails.percentage_sold}% sold
                    </span>
                    <span>
                      {investmentDetails.total_investors} investors
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-7">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="investment-amount"
                    className="text-sm font-bold"
                  >
                    Investment amount
                  </label>
                  <span className="text-xs text-slate-500">
                    Min {formatAED(MIN_INVESTMENT)}
                  </span>
                </div>

                <div className="relative mt-3">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                    AED
                  </span>

                  <input
                    id="investment-amount"
                    type="text"
                    inputMode="numeric"
                    value={formatInputValue(investmentAmount)}
                    onChange={(event) =>
                      handleAmountInput(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-14 pr-4 text-lg font-bold outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                  />
                </div>

                <input
                  type="range"
                  min={MIN_INVESTMENT}
                  max={MAX_INVESTMENT}
                  step={50_000}
                  value={investmentAmount}
                  onChange={(event) =>
                    setAmount(Number(event.target.value))
                  }
                  className="mt-5 w-full accent-[#00366c]"
                  aria-label="Investment amount"
                />

                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span>{formatAED(MIN_INVESTMENT)}</span>
                  <span>{formatAED(MAX_INVESTMENT)}</span>
                </div>
              </div>

              {sharePrice > 0 && (
                <div className="mt-5 flex items-center justify-between rounded-xl bg-[#00366c]/5 px-4 py-3">
                  <span className="text-sm text-slate-600">
                    Estimated shares
                  </span>
                  <span className="font-bold text-[#00366c]">
                    {shares.toLocaleString()}
                  </span>
                </div>
              )}

              <div className="my-6 h-px bg-slate-200" />

              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Investment</span>
                  <span className="font-semibold">
                    {formatAED(actualInvestmentAmount)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">DLD fee (4%)</span>
                  <span className="font-semibold">
                    {formatAED(dldFee)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">Trustee fee</span>
                  <span className="font-semibold">
                    {formatAED(TRUSTEE_FEE)}
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between border-t border-slate-200 pt-4">
                  <span className="font-bold">Total payable</span>
                  <span className="text-2xl font-bold text-[#00366c]">
                    {formatAED(totalPayable)}
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
                  <input
                    type="checkbox"
                    checked={fundingAcknowledged}
                    onChange={(event) =>
                      setFundingAcknowledged(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 accent-[#00366c]"
                  />
                  <span className="text-xs leading-5 text-slate-600">
                    I acknowledge the 72-hour funding window for this
                    investment.
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
                  <input
                    type="checkbox"
                    checked={sourceOfFundsConfirmed}
                    onChange={(event) =>
                      setSourceOfFundsConfirmed(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 accent-[#00366c]"
                  />
                  <span className="text-xs leading-5 text-slate-600">
                    I confirm that the source of funds complies with
                    applicable requirements.
                  </span>
                </label>
              </div>

              {investmentDetails &&
                sharePrice > 0 &&
                shares > availableShares && (
                  <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    The selected investment exceeds the available shares for
                    this property.
                  </p>
                )}

              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => void handleConfirmInvestment()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Creating Investment...
                  </>
                ) : (
                  <>
                    Confirm Investment
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-200 pt-5">
                <div className="text-center">
                  <ShieldCheck className="mx-auto h-5 w-5 text-[#00366c]" />
                  <p className="mt-1 text-[10px] font-medium text-slate-500">
                    Secure
                  </p>
                </div>
                <div className="text-center">
                  <LockKeyhole className="mx-auto h-5 w-5 text-[#00366c]" />
                  <p className="mt-1 text-[10px] font-medium text-slate-500">
                    Protected
                  </p>
                </div>
                <div className="text-center">
                  <WalletCards className="mx-auto h-5 w-5 text-[#00366c]" />
                  <p className="mt-1 text-[10px] font-medium text-slate-500">
                    Escrow
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_0.8fr]">
          <div className="rounded-[20px] border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#00366c]/10 p-2.5 text-[#00366c]">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold">Dedicated Account Manager</h2>
                <p className="text-sm text-slate-500">
                  Support throughout your investment journey.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
              <div>
                <p className="font-semibold">DomyHeritage Investment Desk</p>
                <p className="mt-1 text-sm text-slate-500">
                  Institutional investment support
                </p>
              </div>

              <div className="flex items-center gap-2 text-sm font-semibold text-[#00366c]">
                <MessageCircle className="h-4 w-4" />
                Investment Support
              </div>
            </div>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-[#00366c] p-6 text-white">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/10 p-2.5">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold">Secure Transaction</h2>
                <p className="text-sm text-white/70">
                  Your transaction is handled through the secure investment
                  and payment workflow.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2 text-sm text-white/80">
              <ImageIcon className="h-4 w-4" />
              Verified property information
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
