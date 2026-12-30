import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";

type PropertyImage = {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
};

type PropertyResponse = {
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
  user?: Record<string, unknown>;
  created_at: string;
};

type InvestmentResponse = {
  id: string;
  property_title: string;
  total_shares: number;
  price_per_share: string;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
};

type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: string;
};

type PropertyComparisonData = {
  property: PropertyResponse;
  investment: InvestmentResponse | null;
};

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "back":
      return (
        <svg {...props}>
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </svg>
      );

    case "more":
      return (
        <svg {...props}>
          <circle cx="5" cy="12" r="1" fill="currentColor" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
          <circle cx="19" cy="12" r="1" fill="currentColor" />
        </svg>
      );

    case "payments":
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 9h18" />
          <path d="M7 15h4" />
        </svg>
      );

    case "trend":
      return (
        <svg {...props}>
          <path d="M3 17 9 11l4 4 8-9" />
          <path d="M15 6h6v6" />
        </svg>
      );

    case "home":
      return (
        <svg {...props}>
          <path d="m3 10 9-7 9 7" />
          <path d="M5 9v11h14V9" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );

    case "shield":
      return (
        <svg {...props}>
          <path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );

    case "check":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 2.5 2.5L16 9" />
        </svg>
      );

    case "search":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 5 5" />
        </svg>
      );

    case "invest":
      return (
        <svg {...props}>
          <path d="M4 19V9" />
          <path d="M10 19V5" />
          <path d="M16 19v-7" />
          <path d="M3 19h17" />
        </svg>
      );

    case "wallet":
      return (
        <svg {...props}>
          <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5v-9Z" />
          <path d="M4 8h15" />
          <path d="M15 12h6v4h-6a2 2 0 0 1 0-4Z" />
        </svg>
      );

    case "person":
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c.8-3.2 3.1-5 7-5s6.2 1.8 7 5" />
        </svg>
      );

    case "arrow":
      return (
        <svg {...props}>
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      );

    default:
      return null;
  }
}

function MetricIcon({ name }: { name: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf4ff] text-[#00366c]">
      <Icon name={name} size={18} />
    </span>
  );
}

function MetricRow({
  icon,
  label,
  first,
  second,
  firstBest,
  secondBest,
}: {
  icon: string;
  label: string;
  first: string;
  second: string;
  firstBest?: boolean;
  secondBest?: boolean;
}) {
  return (
    <tr className="hover:bg-[#f7f9fc]">
      <td className="sticky left-0 z-20 min-w-[190px] border-r border-[#c2c6d2] bg-white p-4 md:min-w-[270px] md:p-5">
        <div className="flex items-center gap-3">
          <MetricIcon name={icon} />
          <span className="text-sm font-medium leading-5 text-[#424751] md:text-base">
            {label}
          </span>
        </div>
      </td>

      <td
        className={`min-w-[280px] border-r border-[#c2c6d2] p-5 text-center md:min-w-[330px] ${
          firstBest ? "bg-[#edf4ff]" : "bg-white"
        }`}
      >
        <span
          className={`text-lg md:text-xl ${
            firstBest
              ? "font-bold text-[#00366c]"
              : "font-medium text-[#191c1e]"
          }`}
        >
          {first}
        </span>
      </td>

      <td
        className={`min-w-[280px] p-5 text-center md:min-w-[330px] ${
          secondBest ? "bg-[#edf4ff]" : "bg-white"
        }`}
      >
        <span
          className={`text-lg md:text-xl ${
            secondBest
              ? "font-bold text-[#00366c]"
              : "font-medium text-[#191c1e]"
          }`}
        >
          {second}
        </span>
      </td>
    </tr>
  );
}

function formatCurrency(value: string, currency: string) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return `${currency} ${value}`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function getPrimaryImage(property: PropertyResponse) {
  const primary = property.images?.find((image) => image.is_primary);

  return (
    primary?.image_url ||
    property.images?.[0]?.image_url ||
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85"
  );
}

function getLocation(property: PropertyResponse) {
  return [property.city, property.state, property.country]
    .filter(Boolean)
    .join(", ");
}

function PropertyHeader({
  item,
  bestMatch,
  onInvest,
  onDetails,
}: {
  item: PropertyComparisonData;
  bestMatch: boolean;
  onInvest: () => void;
  onDetails: () => void;
}) {
  const { property, investment } = item;

  const price = formatCurrency(property.price, property.currency);

  return (
    <div
      className={`min-w-[280px] border-l border-[#c2c6d2] ${
        bestMatch ? "bg-[#f7fbff]" : "bg-white"
      }`}
    >
      <div className="p-4 md:p-6">
        <div className="relative mb-4 overflow-hidden rounded-xl border border-[#c2c6d2]">
          <img
            src={getPrimaryImage(property)}
            alt={property.property_title}
            className="h-36 w-full object-cover md:h-40"
          />

          {bestMatch && (
            <span className="absolute left-3 top-3 rounded-full bg-[#00366c] px-3 py-1 text-[11px] font-semibold text-white">
              Comparison
            </span>
          )}
        </div>

        <h2 className="truncate text-lg font-bold text-[#00366c] md:text-xl">
          {property.property_title}
        </h2>

        <p className="mt-1 text-sm text-[#737782]">
          {getLocation(property) || "Location unavailable"}
        </p>

        <span
          className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            property.is_verified
              ? "bg-[#ffdfa0] text-[#5c4300]"
              : "bg-[#e6e8eb] text-[#424751]"
          }`}
        >
          {property.is_verified && <Icon name="check" size={13} />}
          {property.is_verified ? "Verified Property" : "Verification Pending"}
        </span>
      </div>

      <div className="border-t border-[#c2c6d2] p-4 md:p-6">
        <p className="mb-3 text-center text-xs text-[#737782]">
          Property price{" "}
          <span className="font-bold text-[#191c1e]">{price}</span>
        </p>

        {investment && (
          <p className="mb-3 text-center text-xs text-[#737782]">
            Price per share{" "}
            <span className="font-bold text-[#191c1e]">
              {formatCurrency(
                investment.price_per_share,
                property.currency,
              )}
            </span>
          </p>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onInvest}
            className={`w-full rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] ${
              bestMatch
                ? "bg-[#00366c] text-white hover:bg-[#0b4d91]"
                : "border-2 border-[#00366c] text-[#00366c] hover:bg-[#edf4ff]"
            }`}
          >
            {bestMatch ? "Invest" : "Invest"}
          </button>

          <button
            type="button"
            onClick={onDetails}
            className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-[#f2f4f7]"
          >
            View Details
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PropertyComparison() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const firstPropertyId =
    searchParams.get("property1") ||
    searchParams.get("first") ||
    searchParams.get("propertyId1") ||
    "";

  const secondPropertyId =
    searchParams.get("property2") ||
    searchParams.get("second") ||
    searchParams.get("propertyId2") ||
    "";

  const [comparison, setComparison] = useState<
    [PropertyComparisonData, PropertyComparisonData] | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadComparison = async () => {
      if (!firstPropertyId || !secondPropertyId) {
        setComparison(null);
        setError(
          "Two property IDs are required to compare properties.",
        );
        setLoading(false);
        return;
      }

      if (firstPropertyId === secondPropertyId) {
        setComparison(null);
        setError(
          "Please select two different properties for comparison.",
        );
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [firstPropertyResponse, secondPropertyResponse] =
          await Promise.all([
            api(
              `/property/${encodeURIComponent(firstPropertyId)}`,
            ) as Promise<ApiResponse<PropertyResponse>>,
            api(
              `/property/${encodeURIComponent(secondPropertyId)}`,
            ) as Promise<ApiResponse<PropertyResponse>>,
          ]);

        if (
          !firstPropertyResponse?.success ||
          !firstPropertyResponse?.data
        ) {
          throw new Error("Unable to load the first property.");
        }

        if (
          !secondPropertyResponse?.success ||
          !secondPropertyResponse?.data
        ) {
          throw new Error("Unable to load the second property.");
        }

        const [firstInvestment, secondInvestment] =
          await Promise.all([
            api(
              `/investment/property/${encodeURIComponent(firstPropertyId)}`,
            )
              .then(
                (response) =>
                  response as ApiResponse<InvestmentResponse>,
              )
              .catch(() => null),

            api(
              `/investment/property/${encodeURIComponent(secondPropertyId)}`,
            )
              .then(
                (response) =>
                  response as ApiResponse<InvestmentResponse>,
              )
              .catch(() => null),
          ]);

        if (cancelled) {
          return;
        }

        setComparison([
          {
            property: firstPropertyResponse.data,
            investment:
              firstInvestment?.success && firstInvestment.data
                ? firstInvestment.data
                : null,
          },
          {
            property: secondPropertyResponse.data,
            investment:
              secondInvestment?.success && secondInvestment.data
                ? secondInvestment.data
                : null,
          },
        ]);
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        setComparison(null);

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the properties for comparison.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadComparison();

    return () => {
      cancelled = true;
    };
  }, [firstPropertyId, secondPropertyId]);

  const first = comparison?.[0] ?? null;
  const second = comparison?.[1] ?? null;

  const firstInvestment = first?.investment;
  const secondInvestment = second?.investment;

  const firstPricePerShare = firstInvestment
    ? formatCurrency(
        firstInvestment.price_per_share,
        first.property.currency,
      )
    : "N/A";

  const secondPricePerShare = secondInvestment
    ? formatCurrency(
        secondInvestment.price_per_share,
        second.property.currency,
      )
    : "N/A";

  const firstAvailableShares = firstInvestment
    ? firstInvestment.available_shares.toLocaleString()
    : "N/A";

  const secondAvailableShares = secondInvestment
    ? secondInvestment.available_shares.toLocaleString()
    : "N/A";

  const firstPercentageSold = firstInvestment
    ? `${firstInvestment.percentage_sold}%`
    : "N/A";

  const secondPercentageSold = secondInvestment
    ? `${secondInvestment.percentage_sold}%`
    : "N/A";

  const firstInvestors = firstInvestment
    ? firstInvestment.total_investors.toLocaleString()
    : "N/A";

  const secondInvestors = secondInvestment
    ? secondInvestment.total_investors.toLocaleString()
    : "N/A";

  const firstPropertySize = useMemo(() => {
    if (!first) {
      return "N/A";
    }

    return `${first.property.bedrooms} bd · ${first.property.bathrooms} ba`;
  }, [first]);

  const secondPropertySize = useMemo(() => {
    if (!second) {
      return "N/A";
    }

    return `${second.property.bedrooms} bd · ${second.property.bathrooms} ba`;
  }, [second]);

  const viewDetails = (id: string) => {
    navigate(`/property-details?id=${encodeURIComponent(id)}`);
  };

  const invest = (id: string) => {
    navigate(`/investment?property=${encodeURIComponent(id)}`);
  };

  const retry = () => {
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#d5e3ff] border-t-[#00366c]" />
          <p className="text-sm font-semibold text-[#00366c]">
            Preparing for DomyHeritage
          </p>
          <p className="mt-1 text-sm text-[#737782]">
            Loading property comparison...
          </p>
        </div>
      </div>
    );
  }

  if (!comparison || !first || !second) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e] antialiased">
        <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-4 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] hover:bg-[#eceef1]"
            >
              <Icon name="back" size={21} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-2 text-lg font-bold text-[#00366c]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                D
              </span>
              DomyHeritage
            </button>
          </div>
        </header>

        <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-[720px] items-center justify-center px-5 py-10">
          <section className="w-full rounded-[20px] border border-[#e2e8f0] bg-white p-7 text-center shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-10">
            <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#edf4ff] text-[#00366c]">
              <Icon name="search" size={25} />
            </span>

            <h1 className="text-2xl font-bold text-[#00366c]">
              Unable to compare properties
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#424751]">
              {error ||
                "Select two valid properties before opening the comparison page."}
            </p>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="rounded-xl border-2 border-[#00366c] px-5 py-3 text-sm font-semibold text-[#00366c] hover:bg-[#edf4ff]"
              >
                Go Back
              </button>

              <button
                type="button"
                onClick={retry}
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
              >
                Try Again
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e] antialiased">
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-4 backdrop-blur-md md:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] hover:bg-[#eceef1]"
          >
            <Icon name="back" size={21} />
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-lg font-bold text-[#00366c]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
              D
            </span>
            DomyHeritage
          </button>
        </div>

        <button
          type="button"
          aria-label="More options"
          onClick={() => navigate("/property-search-filters")}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] hover:bg-[#eceef1]"
        >
          <Icon name="more" size={21} />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-5 pb-32 pt-8 md:px-12 md:pb-12 md:pt-10">
        <section className="flex flex-col gap-1 md:items-center md:text-center">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#795900]">
            Investment Opportunities Intelligence
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
            Property Comparison
          </h1>

          <p className="max-w-2xl text-base leading-7 text-[#424751] md:text-lg">
            Compare property and investment information side-by-side using
            current DomyHeritage data.
          </p>
        </section>

        <section className="w-full overflow-hidden rounded-[20px] border border-[#e2e8f0] bg-white shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
          <div className="border-b border-[#c2c6d2] bg-[#f2f4f7] px-4 py-3 md:hidden">
            <p className="text-xs font-medium text-[#424751]">
              Swipe horizontally to compare properties
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse">
              <thead>
                <tr className="bg-[#f2f4f7]">
                  <th className="sticky left-0 z-30 w-[270px] min-w-[190px] bg-[#f2f4f7] p-4 text-left text-xs font-semibold uppercase tracking-wide text-[#424751] md:p-5">
                    Metrics
                  </th>

                  <th className="w-[330px] min-w-[280px] p-0 align-top">
                    <PropertyHeader
                      item={first}
                      bestMatch
                      onInvest={() => invest(first.property.id)}
                      onDetails={() => viewDetails(first.property.id)}
                    />
                  </th>

                  <th className="w-[330px] min-w-[280px] p-0 align-top">
                    <PropertyHeader
                      item={second}
                      bestMatch={false}
                      onInvest={() => invest(second.property.id)}
                      onDetails={() => viewDetails(second.property.id)}
                    />
                  </th>
                </tr>
              </thead>

              <tbody>
                <MetricRow
                  icon="payments"
                  label="Price Per Share"
                  first={firstPricePerShare}
                  second={secondPricePerShare}
                />

                <MetricRow
                  icon="wallet"
                  label="Available Shares"
                  first={firstAvailableShares}
                  second={secondAvailableShares}
                  firstBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    firstInvestment.available_shares >
                      secondInvestment.available_shares
                  }
                  secondBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    secondInvestment.available_shares >
                      firstInvestment.available_shares
                  }
                />

                <MetricRow
                  icon="trend"
                  label="Percentage Sold"
                  first={firstPercentageSold}
                  second={secondPercentageSold}
                  firstBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    firstInvestment.percentage_sold <
                      secondInvestment.percentage_sold
                  }
                  secondBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    secondInvestment.percentage_sold <
                      firstInvestment.percentage_sold
                  }
                />

                <MetricRow
                  icon="person"
                  label="Total Investors"
                  first={firstInvestors}
                  second={secondInvestors}
                  firstBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    firstInvestment.total_investors >
                      secondInvestment.total_investors
                  }
                  secondBest={
                    firstInvestment != null &&
                    secondInvestment != null &&
                    secondInvestment.total_investors >
                      firstInvestment.total_investors
                  }
                />

                <MetricRow
                  icon="home"
                  label="Property Size"
                  first={firstPropertySize}
                  second={secondPropertySize}
                />

                <tr>
                  <td className="sticky left-0 z-20 min-w-[190px] border-r border-[#c2c6d2] bg-white p-4 md:min-w-[270px] md:p-5">
                    <div className="flex items-center gap-3">
                      <MetricIcon name="shield" />

                      <span className="text-sm font-medium text-[#424751] md:text-base">
                        Verification Status
                      </span>
                    </div>
                  </td>

                  <td className="border-r border-[#c2c6d2] p-5 text-center">
                    <span
                      className={`inline-flex items-center gap-2 text-sm font-semibold ${
                        first.property.is_verified
                          ? "text-[#00366c]"
                          : "text-[#737782]"
                      }`}
                    >
                      {first.property.is_verified && (
                        <Icon name="check" size={18} />
                      )}
                      {first.property.is_verified
                        ? "Verified"
                        : "Not Verified"}
                    </span>
                  </td>

                  <td className="p-5 text-center">
                    <span
                      className={`inline-flex items-center gap-2 text-sm font-semibold ${
                        second.property.is_verified
                          ? "text-[#00366c]"
                          : "text-[#737782]"
                      }`}
                    >
                      {second.property.is_verified && (
                        <Icon name="check" size={18} />
                      )}
                      {second.property.is_verified
                        ? "Verified"
                        : "Not Verified"}
                    </span>
                  </td>
                </tr>

                <tr>
                  <td className="sticky left-0 z-20 border-r border-[#c2c6d2] bg-white p-5" />

                  <td className="border-r border-[#c2c6d2] p-5">
                    <button
                      type="button"
                      onClick={() => invest(first.property.id)}
                      className="w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                    >
                      Invest
                    </button>
                  </td>

                  <td className="p-5">
                    <button
                      type="button"
                      onClick={() => invest(second.property.id)}
                      className="w-full rounded-xl border-2 border-[#00366c] px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-[#edf4ff]"
                    >
                      Invest
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex items-start gap-3 rounded-xl border border-[#d5e3ff] bg-[#edf4ff] p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-sm font-bold text-white">
            i
          </span>

          <p className="text-sm leading-6 text-[#424751]">
            Comparison figures are retrieved from the selected property and
            investment records. Review the property's documentation, fees,
            risks, availability, and investment terms before committing
            capital.
          </p>
        </div>
      </main>
    </div>
  );
}
