import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../services/api";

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
}

interface InvestmentDetails {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
}

interface PropertyResponse {
  success?: boolean;
  data?: Property;
}

interface InvestmentDetailsResponse {
  success?: boolean;
  data?: InvestmentDetails;
}

interface InvestmentResponse {
  success?: boolean;
  data?: {
    message?: string;
    investment?: {
      id?: string;
      shares_purchased?: number;
      price_per_share?: string | number;
      total_amount?: number;
      shares_remaining?: number;
      status?: string;
      property?: {
        property_title?: string;
        city?: string;
      };
    };
  };
}

interface Hotspot {
  id: "floorplan" | "materials" | "yield";
  label: string;
  icon: string;
  position: string;
  accent?: boolean;
}

const hotspots: Hotspot[] = [
  {
    id: "floorplan",
    label: "View Floorplan",
    icon: "grid_view",
    position: "top-[32%] left-[25%]",
  },
  {
    id: "materials",
    label: "Material Specs",
    icon: "architecture",
    position: "top-[48%] right-[30%]",
  },
  {
    id: "yield",
    label: "AI Yield",
    icon: "analytics",
    position: "bottom-[31%] left-1/2",
    accent: true,
  },
];

const getImageUrl = (image?: PropertyImage): string | undefined => {
  if (!image) return undefined;
  return image.url || image.image_url || image.src;
};

const formatNumber = (value: number | undefined): string => {
  if (typeof value !== "number") return "—";
  return value.toLocaleString();
};

const formatMoney = (
  value: string | number | undefined,
  currency?: string,
): string => {
  if (value === undefined || value === null || value === "") return "—";

  const numericValue =
    typeof value === "number" ? value : Number.parseFloat(value);

  if (!Number.isNaN(numericValue)) {
    return `${currency ? `${currency} ` : ""}${numericValue.toLocaleString()}`;
  }

  return `${currency ? `${currency} ` : ""}${String(value)}`;
};

export default function ARInteractivePreview() {
  const navigate = useNavigate();
  const { id, propertyId } = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const resolvedPropertyId = propertyId || id;

  const [property, setProperty] = useState<Property | null>(null);
  const [investment, setInvestment] = useState<InvestmentDetails | null>(null);
  const [shares, setShares] = useState(1);
  const [activeHotspot, setActiveHotspot] = useState<
    "floorplan" | "materials" | "yield" | null
  >(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showInvestment, setShowInvestment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [investmentLoading, setInvestmentLoading] = useState(false);
  const [confirmingInvestment, setConfirmingInvestment] = useState(false);
  const [error, setError] = useState("");
  const [investmentError, setInvestmentError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadPageData = useCallback(async () => {
    if (!resolvedPropertyId) {
      setError("Property ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [propertyResponse, investmentResponse] = await Promise.all([
        api<PropertyResponse>(`/property/${resolvedPropertyId}`),
        api<InvestmentDetailsResponse>(
          `/investment/property/${resolvedPropertyId}`,
        ),
      ]);

      setProperty(propertyResponse.data || null);
      setInvestment(investmentResponse.data || null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load property information.",
      );
    } finally {
      setLoading(false);
    }
  }, [resolvedPropertyId]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const propertyImage = useMemo(
    () => getImageUrl(property?.images?.[0]),
    [property?.images],
  );

  const propertyLocation = useMemo(() => {
    if (!property) return "Property location";

    const parts = [
      property.address,
      property.city,
      property.state,
      property.country,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(", ") : "Location unavailable";
  }, [property]);

  const propertyTitle =
    property?.property_title || investment?.property_title || "Property";

  const maximumShares = Math.max(investment?.available_shares || 0, 0);

  const totalInvestment = useMemo(() => {
    const price =
      typeof investment?.price_per_share === "number"
        ? investment.price_per_share
        : Number.parseFloat(String(investment?.price_per_share || "0"));

    if (Number.isNaN(price)) return 0;

    return price * shares;
  }, [investment?.price_per_share, shares]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate("/properties");
  };

  const handleHotspot = (hotspotId: Hotspot["id"]) => {
    setActiveHotspot((current) =>
      current === hotspotId ? null : hotspotId,
    );
    setShowDetails(true);
  };

  const handleInvestmentDetails = async () => {
    if (!resolvedPropertyId) return;

    setShowInvestment(true);
    setInvestmentError("");
    setInvestmentLoading(true);

    try {
      const response = await api<InvestmentDetailsResponse>(
        `/investment/property/${resolvedPropertyId}`,
      );

      setInvestment(response.data || null);

      const available = response.data?.available_shares ?? 0;

      if (available > 0 && shares > available) {
        setShares(available);
      }
    } catch (requestError) {
      setInvestmentError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to refresh investment details.",
      );
    } finally {
      setInvestmentLoading(false);
    }
  };

  const handleConfirmInvestment = async () => {
    if (!resolvedPropertyId) {
      setInvestmentError("Property ID is missing.");
      return;
    }

    if (!investment) {
      setInvestmentError("Investment information is unavailable.");
      return;
    }

    if (!Number.isInteger(shares) || shares < 1) {
      setInvestmentError("Enter at least 1 share.");
      return;
    }

    if (
      typeof investment.available_shares === "number" &&
      shares > investment.available_shares
    ) {
      setInvestmentError(
        `Only ${investment.available_shares.toLocaleString()} shares are currently available.`,
      );
      return;
    }

    setConfirmingInvestment(true);
    setInvestmentError("");
    setSuccessMessage("");

    try {
      const response = await api<InvestmentResponse>("/investment/invest", {
        method: "POST",
        body: JSON.stringify({
          property_id: resolvedPropertyId,
          shares,
        }),
      });

      setSuccessMessage(
        response.data?.message || "Investment created successfully.",
      );

      if (response.data?.investment?.shares_remaining !== undefined) {
        setInvestment((current) =>
          current
            ? {
                ...current,
                available_shares:
                  response.data?.investment?.shares_remaining,
              }
            : current,
        );
      }
    } catch (requestError) {
      setInvestmentError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to complete the investment.",
      );
    } finally {
      setConfirmingInvestment(false);
    }
  };

  if (!!resolvedPropertyId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07111f] px-5 py-12 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-2xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ffc641]/30 bg-[#ffc641]/10">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-8 w-8 text-[#ffc641]"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5.5 9v11h13V9" />
              <path d="M9 20v-6h6v6" />
            </svg>
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffc641]">
            DomyHeritage
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Explore Properties
          </h1>

          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-white/65">
            Select a property to explore its AR preview and available investment information.
          </p>

          <button
            type="button"
            onClick={() => navigate("/explore-properties")}
            className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#D4A017] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#b98b12] focus:outline-none focus:ring-2 focus:ring-[#ffc641] focus:ring-offset-2 focus:ring-offset-[#07111f] sm:w-auto"
          >
            Explore Properties
          </button>
        </section>
      </main>
    );
  }

  const renderHotspotDetails = () => {
    if (activeHotspot === "floorplan") {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-2xl text-white">
              grid_view
            </span>
            <h3 className="text-lg font-bold text-white">Floorplan</h3>
          </div>
          <p className="text-sm leading-6 text-white/75">
            Floorplan visualization is available as part of the AR preview.
            Detailed floorplan data is not provided by the current backend API.
          </p>
        </div>
      );
    }

    if (activeHotspot === "materials") {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-2xl text-white">
              architecture
            </span>
            <h3 className="text-lg font-bold text-white">Material Specs</h3>
          </div>
          <p className="text-sm leading-6 text-white/75">
            Material specifications are presented by the AR experience. No
            dedicated material-specification endpoint is available in the
            current backend API.
          </p>
        </div>
      );
    }

    if (activeHotspot === "yield") {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-2xl text-[#ffc641]">
              analytics
            </span>
            <h3 className="text-lg font-bold text-white">
              AI Investment Data
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-xs text-white/60">Percentage Sold</p>
              <p className="mt-1 text-lg font-bold text-white">
                {investment?.percentage_sold !== undefined
                  ? `${investment.percentage_sold}%`
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-xs text-white/60">Investors</p>
              <p className="mt-1 text-lg font-bold text-white">
                {formatNumber(investment?.total_investors)}
              </p>
            </div>
          </div>

          <p className="text-sm leading-6 text-white/75">
            The current backend provides investment statistics, but it does not
            return a projected-yield percentage.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h3 className="text-lg font-bold text-white">AR Preview</h3>
        <p className="text-sm leading-6 text-white/75">
          Select a hotspot to explore the available property information.
        </p>
      </div>
    );
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050b12] font-['Inter'] text-white">
      <div className="absolute inset-0">
        {propertyImage ? (
          <img
            src={propertyImage}
            alt={propertyTitle}
            className="h-full w-full object-cover"
          />
        ) : (
          <img
            src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2200&q=85"
            alt="Simulated architectural interior"
            className="h-full w-full object-cover"
          />
        )}

        <div className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />
      </div>

      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.35) 1px, transparent 1px)",
          backgroundSize: "50px 50px",
        }}
      />

      <div className="pointer-events-none absolute left-0 right-0 top-1/3 h-px bg-white/60 shadow-[0_0_20px_rgba(255,255,255,.8)]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="flex items-center justify-between p-4 sm:p-6">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>

          <div className="flex items-center gap-2 rounded-full bg-black/45 px-4 py-2 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#ffc641]" />
            <span className="text-xs font-semibold tracking-wider">
              AR ACTIVE
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDetails((current) => !current)}
            aria-label="Toggle details"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65"
          >
            <span className="material-symbols-outlined">more_vert</span>
          </button>
        </header>

        {error && (
          <div className="mx-4 rounded-2xl border border-red-300/20 bg-red-500/15 p-4 text-sm text-white backdrop-blur-md sm:mx-6">
            {error}
          </div>
        )}

        <div className="flex flex-1 flex-col justify-center px-4 pb-48 sm:px-8">
          {loading ? (
            <div className="mx-auto rounded-2xl bg-black/45 px-6 py-4 text-sm backdrop-blur-md">
              Loading property preview...
            </div>
          ) : (
            <>
              {hotspots.map((hotspot) => {
                const isActive = activeHotspot === hotspot.id;

                return (
                  <button
                    key={hotspot.id}
                    type="button"
                    onClick={() => handleHotspot(hotspot.id)}
                    className={`absolute ${hotspot.position} group flex -translate-x-1/2 items-center gap-2`}
                  >
                    <span
                      className={`relative flex h-12 w-12 items-center justify-center rounded-full border backdrop-blur-md transition ${
                        hotspot.accent
                          ? "border-[#ffc641] bg-[#ffc641]/20"
                          : "border-white/60 bg-black/35"
                      } ${isActive ? "scale-110" : "group-hover:scale-110"}`}
                    >
                      <span
                        className={`material-symbols-outlined ${
                          hotspot.accent
                            ? "text-[#ffc641]"
                            : "text-white"
                        }`}
                      >
                        {hotspot.icon}
                      </span>
                      <span className="absolute inset-0 animate-ping rounded-full border border-white/20" />
                    </span>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-md ${
                        hotspot.accent
                          ? "bg-[#ffc641] text-[#1b1600]"
                          : "bg-black/55 text-white"
                      }`}
                    >
                      {hotspot.label}
                    </span>
                  </button>
                );
              })}

              <div className="mx-auto mt-12 max-w-md text-center">
                <div className="rounded-2xl bg-black/40 px-5 py-4 backdrop-blur-md">
                  <p className="text-sm font-medium text-white">
                    {propertyTitle}
                  </p>
                  <p className="mt-1 text-xs text-white/65">
                    {propertyLocation}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {showDetails && (
          <div className="absolute bottom-36 left-4 right-4 z-30 rounded-3xl border border-white/15 bg-black/75 p-5 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-6 sm:w-[380px]">
            {renderHotspotDetails()}
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 z-20 p-4 sm:p-6">
          <div className="mx-auto max-w-3xl overflow-hidden rounded-[28px] border border-white/15 bg-black/75 shadow-2xl backdrop-blur-xl">
            <div className="flex items-start justify-between gap-4 p-5 sm:p-6">
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#ffc641] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1b1600]">
                    {property?.property_category ||
                      property?.property_type ||
                      "Property"}
                  </span>

                  {property?.is_verified && (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                      <span className="material-symbols-outlined text-sm">
                        verified
                      </span>
                      Verified
                    </span>
                  )}
                </div>

                <h1 className="truncate text-xl font-bold sm:text-2xl">
                  {propertyTitle}
                </h1>

                <p className="mt-1 flex items-center gap-1 text-sm text-white/65">
                  <span className="material-symbols-outlined text-base">
                    location_on
                  </span>
                  <span className="truncate">{propertyLocation}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={handleInvestmentDetails}
                className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold transition hover:bg-white/15"
              >
                Investment
              </button>
            </div>

            <div className="grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 sm:grid-cols-4">
              <div className="bg-black/50 p-4">
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  Available Shares
                </p>
                <p className="mt-1 font-bold">
                  {formatNumber(investment?.available_shares)}
                </p>
              </div>

              <div className="bg-black/50 p-4">
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  Price / Share
                </p>
                <p className="mt-1 font-bold">
                  {formatMoney(
                    investment?.price_per_share,
                    property?.currency,
                  )}
                </p>
              </div>

              <div className="bg-black/50 p-4">
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  Sold
                </p>
                <p className="mt-1 font-bold">
                  {investment?.percentage_sold !== undefined
                    ? `${investment.percentage_sold}%`
                    : "—"}
                </p>
              </div>

              <div className="bg-black/50 p-4">
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  Investors
                </p>
                <p className="mt-1 font-bold">
                  {formatNumber(investment?.total_investors)}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <p className="text-xs text-white/50">AR environment</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Camera environment simulated
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setInvestmentError("");
                  setSuccessMessage("");
                  setShowInvestment(true);
                  void handleInvestmentDetails();
                }}
                className="rounded-2xl bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#1b1600] transition hover:brightness-105"
              >
                Confirm Investment
              </button>
            </div>
          </div>
        </div>
      </div>

      {showInvestment && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#101820] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#ffc641]">
                  Investment
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  {propertyTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowInvestment(false)}
                aria-label="Close investment dialog"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"
              >
                <span className="material-symbols-outlined text-lg">
                  close
                </span>
              </button>
            </div>

            {investmentLoading ? (
              <div className="py-10 text-center text-sm text-white/60">
                Refreshing investment information...
              </div>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/5 p-4">
                    <p className="text-xs text-white/50">Price per share</p>
                    <p className="mt-1 font-bold text-white">
                      {formatMoney(
                        investment?.price_per_share,
                        property?.currency,
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/5 p-4">
                    <p className="text-xs text-white/50">Available</p>
                    <p className="mt-1 font-bold text-white">
                      {formatNumber(investment?.available_shares)}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="investment-shares"
                    className="text-sm font-semibold text-white"
                  >
                    Number of shares
                  </label>

                  <div className="mt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setShares((current) => Math.max(1, current - 1))
                      }
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xl"
                    >
                      −
                    </button>

                    <input
                      id="investment-shares"
                      type="number"
                      min={1}
                      max={maximumShares || undefined}
                      value={shares}
                      onChange={(event) => {
                        const nextValue = Number.parseInt(
                          event.target.value,
                          10,
                        );

                        setShares(
                          Number.isNaN(nextValue)
                            ? 1
                            : Math.max(1, nextValue),
                        );
                      }}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 text-center font-bold text-white outline-none focus:border-[#ffc641]"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShares((current) =>
                          maximumShares > 0
                            ? Math.min(maximumShares, current + 1)
                            : current + 1,
                        )
                      }
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xl"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/5 p-4">
                  <span className="text-sm text-white/55">Total amount</span>
                  <span className="text-lg font-bold text-white">
                    {formatMoney(totalInvestment, property?.currency)}
                  </span>
                </div>

                {investmentError && (
                  <div className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-200">
                    {investmentError}
                  </div>
                )}

                {successMessage && (
                  <div className="mt-4 rounded-xl bg-emerald-500/15 p-3 text-sm text-emerald-200">
                    {successMessage}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleConfirmInvestment}
                  disabled={confirmingInvestment || Boolean(successMessage)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ffc641] px-5 py-3.5 text-sm font-bold text-[#1b1600] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirmingInvestment ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-lg">
                        progress_activity
                      </span>
                      Processing...
                    </>
                  ) : successMessage ? (
                    <>
                      <span className="material-symbols-outlined text-lg">
                        check_circle
                      </span>
                      Investment Confirmed
                    </>
                  ) : (
                    <>
                      Confirm Investment
                      <span className="material-symbols-outlined text-lg">
                        arrow_forward
                      </span>
                    </>
                  )}
                </button>

                {successMessage && (
                  <button
                    type="button"
                    onClick={() => navigate("/investment")}
                    className="mt-3 w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white"
                  >
                    View Investment
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
