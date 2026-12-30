import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import PortfolioOverview from "./components/PortfolioOverview";
import FeaturedAssets from "./components/FeaturedAssets";
import MarketTrends from "./components/MarketTrends";
import type {
  InvestmentOpportunitiesAsset,
  InvestmentOpportunitiesInsight,
  MarketDataPoint,
  MarketReport,
  PortfolioStats,
} from "./types";
import api from "../../services/api";

interface InvestmentRecord {
  id: string;
  user_id?: string;
  property_id?: string;
  shares?: number;
  shares_purchased?: number;
  amount?: number | string;
  total_amount?: number | string;
  price_per_share?: number | string;
  shares_remaining?: number;
  status?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: number | string;
    total_shares?: number;
    images?: Array<{
      image_url?: string;
      url?: string;
    }>;
  };
}

interface MyInvestmentsResponse {
  success: boolean;
  data?: {
    data?: InvestmentRecord[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
  };
}

interface ApprovedProperty {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  images?: Array<{
    id?: string;
    image_url?: string;
    is_primary?: boolean;
    url?: string;
  }>;
}

interface ApprovedPropertiesResponse {
  success: boolean;
  data?: {
    data?: ApprovedProperty[];
    meta?: {
      total?: number;
      page?: number;
      limit?: number;
      total_pages?: number;
    };
  };
}

interface InvestmentPropertyDetails {
  id: string;
  property_title: string;
  price?: string | number;
  city?: string;
  state?: string;
  total_shares: number;
  price_per_share: string | number;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
}

interface InvestmentPropertyResponse {
  success: boolean;
  data?: InvestmentPropertyDetails;
}

interface InvestResponse {
  success: boolean;
  data?: {
    message?: string;
    investment?: {
      id: string;
      shares_purchased: number;
      price_per_share: string | number;
      total_amount: number | string;
      shares_remaining: number;
      status: string;
      property?: {
        property_title?: string;
        city?: string;
      };
    };
  };
}

interface ModalState {
  propertyId: string;
  asset: InvestmentOpportunitiesAsset;
  details: InvestmentPropertyDetails | null;
}

const fallbackMarketData: MarketDataPoint[] = [
  { label: "Jan", value: 72 },
  { label: "Feb", value: 76 },
  { label: "Mar", value: 74 },
  { label: "Apr", value: 81 },
  { label: "May", value: 85 },
  { label: "Jun", value: 89 },
  { label: "Jul", value: 94 },
];

const defaultInsight: InvestmentOpportunitiesInsight = {
  title: "Fractional ownership",
  description:
    "Review approved fractional properties and use the investment details to check share availability before purchasing.",
  highlight: "approved fractional properties",
};

const defaultReport: MarketReport = {
  title: "Investment Market Report",
  subtitle:
    "Investment and portfolio information available on this page.",
};

function numeric(
  value: number | string | null | undefined,
): number {
  const result =
    typeof value === "number"
      ? value
      : Number(
          String(value ?? "").replace(/,/g, ""),
        );

  return Number.isFinite(result) ? result : 0;
}

function formatCurrency(
  value: number | string | null | undefined,
): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(numeric(value));
}

function formatNumber(
  value: number | string | null | undefined,
): string {
  return new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 0,
  }).format(numeric(value));
}

function formatPercentage(
  value: number | string | null | undefined,
): string {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return "—";
  }

  return `${numeric(value)}%`;
}

function getPrimaryImage(
  property: ApprovedProperty,
): string {
  if (!Array.isArray(property.images)) {
    return "";
  }

  const primary = property.images.find(
    (image) =>
      image?.is_primary &&
      image?.image_url,
  );

  if (primary?.image_url) {
    return primary.image_url;
  }

  const first = property.images[0];

  return (
    first?.image_url ||
    first?.url ||
    ""
  );
}

function mapPropertyToAsset(
  property: ApprovedProperty,
): InvestmentOpportunitiesAsset {
  return {
    id: property.id,
    name: property.property_title,
    location:
      property.city ||
      property.state ||
      property.address ||
      "Nigeria",
    tier:
      property.property_category ||
      "Investment",
    image: getPrimaryImage(property),
    roi: "—",
    yield: "—",
    risk: property.is_verified
      ? "Verified"
      : "—",
    sharePrice: "View details",
  };
}

function mapInvestmentToAsset(
  investment: InvestmentRecord,
): InvestmentOpportunitiesAsset | null {
  const propertyId =
    investment.property_id ||
    investment.property?.id;

  if (!propertyId) {
    return null;
  }

  return {
    id: propertyId,
    name:
      investment.property?.property_title ||
      "My Investment",
    location:
      investment.property?.city ||
      investment.property?.state ||
      "Nigeria",
    tier: "Owned",
    image:
      investment.property?.images?.[0]
        ?.image_url ||
      investment.property?.images?.[0]?.url ||
      "",
    roi: "—",
    yield: "—",
    risk: "—",
    sharePrice: formatCurrency(
      investment.price_per_share ??
        investment.property?.price_per_share ??
        0,
    ),
  };
}

function buildPortfolioStats(
  summary:
    | {
        total_investments?: number;
        total_invested?: number | string;
      }
    | undefined,
): PortfolioStats {
  const totalInvested = numeric(
    summary?.total_invested,
  );

  const totalInvestments = numeric(
    summary?.total_investments,
  );

  return {
    totalValue: formatCurrency(totalInvested),
    yearlyChange: "—",
    activeAssets: formatNumber(totalInvestments),
    monthlyYield: "—",
    rentalDividends: "—",
    appreciation: "—",
    rentalProgress: 0,
    appreciationProgress: 0,
  };
}

function downloadTextFile(
  filename: string,
  content: string,
): void {
  const blob = new Blob([content], {
    type: "text/plain;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

export default function InvestmentOpportunities() {
  const [assets, setAssets] = useState<
    InvestmentOpportunitiesAsset[]
  >([]);

  const [investments, setInvestments] = useState<
    InvestmentRecord[]
  >([]);

  const [portfolioStats, setPortfolioStats] =
    useState<PortfolioStats>(
      buildPortfolioStats(undefined),
    );

  const [loading, setLoading] =
    useState(true);

  const [propertyLoading, setPropertyLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [modal, setModal] =
    useState<ModalState | null>(null);

  const [shares, setShares] =
    useState(1);

  const [investing, setInvesting] =
    useState(false);

  const [investmentError, setInvestmentError] =
    useState("");

  const [investmentSuccess, setInvestmentSuccess] =
    useState("");

  const [downloadingReport, setDownloadingReport] =
    useState(false);

  const loadInvestmentData =
    useCallback(async () => {
      setLoading(true);
      setError("");

      const [
        investmentsResult,
        propertiesResult,
      ] = await Promise.allSettled([
        api<MyInvestmentsResponse>(
          "/investment/my-investments",
        ),

        api<ApprovedPropertiesResponse>(
          "/property/fetch-approve-property?category=invest&page=1&limit=10",
        ),
      ]);

      let loadedAnything = false;

      if (
        investmentsResult.status ===
        "fulfilled"
      ) {
        loadedAnything = true;

        const response =
          investmentsResult.value;

        const records =
          response.data?.data || [];

        setInvestments(records);

        setPortfolioStats(
          buildPortfolioStats(
            response.data?.summary,
          ),
        );
      }

      if (
        propertiesResult.status ===
        "fulfilled"
      ) {
        loadedAnything = true;

        const response =
          propertiesResult.value;

        const properties =
          response.data?.data || [];

        setAssets(
          properties.map(
            mapPropertyToAsset,
          ),
        );
      }

      if (!loadedAnything) {
        setAssets([]);
        setInvestments([]);

        setPortfolioStats(
          buildPortfolioStats(undefined),
        );

        setError(
          "Unable to load investment data. Please try again.",
        );
      } else if (
        investmentsResult.status ===
          "rejected" ||
        propertiesResult.status ===
          "rejected"
      ) {
        setError(
          "Some investment information could not be loaded. The available sections are still shown.",
        );
      }

      setLoading(false);
    }, []);

  useEffect(() => {
    void loadInvestmentData();
  }, [loadInvestmentData]);

  const openInvestmentModal = async (
    asset: InvestmentOpportunitiesAsset,
  ) => {
    setInvestmentError("");
    setInvestmentSuccess("");
    setShares(1);

    setModal({
      propertyId: asset.id,
      asset,
      details: null,
    });

    setPropertyLoading(true);

    try {
      const response =
        await api<InvestmentPropertyResponse>(
          `/investment/property/${asset.id}`,
        );

      if (!response.data) {
        throw new Error(
          "Investment information for this property is unavailable.",
        );
      }

      setModal((current) =>
        current
          ? {
              ...current,
              details: response.data!,
            }
          : current,
      );
    } catch (requestError) {
      console.error(
        "Failed to load investment property:",
        requestError,
      );

      setInvestmentError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load investment details.",
      );
    } finally {
      setPropertyLoading(false);
    }
  };

  const closeInvestmentModal = () => {
    if (investing) {
      return;
    }

    setModal(null);
    setShares(1);
    setInvestmentError("");
    setInvestmentSuccess("");
  };

  const maxShares = useMemo(() => {
    return modal?.details
      ? Math.max(
          0,
          numeric(
            modal.details.available_shares,
          ),
        )
      : 0;
  }, [modal]);

  const pricePerShare = useMemo(() => {
    return modal?.details
      ? numeric(
          modal.details.price_per_share,
        )
      : 0;
  }, [modal]);

  const totalInvestment = useMemo(
    () =>
      Math.max(0, shares) *
      pricePerShare,
    [shares, pricePerShare],
  );

  const handleSharesChange = (
    value: string,
  ) => {
    if (value === "") {
      setShares(1);
      return;
    }

    const nextValue =
      Math.floor(Number(value));

    if (!Number.isFinite(nextValue)) {
      return;
    }

    if (nextValue < 1) {
      setShares(1);
      return;
    }

    if (
      maxShares > 0 &&
      nextValue > maxShares
    ) {
      setShares(maxShares);
      return;
    }

    setShares(nextValue);
  };

  const handleInvestment = async () => {
    if (!modal?.details) {
      setInvestmentError(
        "Property investment details are still loading.",
      );
      return;
    }

    if (maxShares <= 0) {
      setInvestmentError(
        "There are no shares currently available for this property.",
      );
      return;
    }

    if (
      shares < 1 ||
      shares > maxShares
    ) {
      setInvestmentError(
        `Please select between 1 and ${formatNumber(
          maxShares,
        )} shares.`,
      );
      return;
    }

    setInvesting(true);
    setInvestmentError("");
    setInvestmentSuccess("");

    try {
      const response =
        await api<InvestResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id:
                modal.propertyId,
              shares,
            }),
          },
        );

      setInvestmentSuccess(
        response.data?.message ||
          "Investment created successfully.",
      );

      await loadInvestmentData();

      const refreshed =
        await api<InvestmentPropertyResponse>(
          `/investment/property/${modal.propertyId}`,
        );

      if (refreshed.data) {
        setModal((current) =>
          current
            ? {
                ...current,
                details:
                  refreshed.data!,
              }
            : current,
        );
      }

      setShares(1);
    } catch (requestError) {
      console.error(
        "Investment failed:",
        requestError,
      );

      setInvestmentError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to complete the investment.",
      );
    } finally {
      setInvesting(false);
    }
  };

  const myInvestmentAssets = useMemo(
    () =>
      investments
        .map(mapInvestmentToAsset)
        .filter(
          (
            asset,
          ): asset is InvestmentOpportunitiesAsset =>
            asset !== null,
        ),
    [investments],
  );

  const handleDownloadReport =
    useCallback(() => {
      setDownloadingReport(true);

      try {
        const rows = [
          "DomyHeritage Investment Market Report",
          `Generated: ${new Date().toLocaleString(
            "en-NG",
          )}`,
          "",
          `Total Portfolio Value: ${portfolioStats.totalValue}`,
          `Active Investments: ${portfolioStats.activeAssets}`,
          `Monthly Yield: ${portfolioStats.monthlyYield}`,
          `Rental Dividends: ${portfolioStats.rentalDividends}`,
          `Appreciation: ${portfolioStats.appreciation}`,
          "",
          "Market Data",
          "Period,Value",
          ...fallbackMarketData.map(
            (point) =>
              `${point.label},${point.value}`,
          ),
          "",
          "My Investments",
          "Property,Shares,Price Per Share,Status",
          ...investments.map(
            (investment) => {
              const name =
                investment.property
                  ?.property_title ||
                "Investment";

              const purchased =
                investment.shares_purchased ??
                investment.shares ??
                0;

              const price =
                investment.price_per_share ??
                investment.property
                  ?.price_per_share ??
                0;

              return [
                `"${name.replace(
                  /"/g,
                  '""',
                )}"`,
                purchased,
                formatCurrency(price),
                investment.status ||
                  "active",
              ].join(",");
            },
          ),
        ];

        downloadTextFile(
          `domyheritage-investment-report-${new Date()
            .toISOString()
            .slice(0, 10)}.csv`,
          rows.join("\n"),
        );
      } finally {
        setDownloadingReport(false);
      }
    }, [
      investments,
      portfolioStats,
    ]);

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1280px] px-5 py-6 md:px-12 md:py-8">
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <span className="material-symbols-outlined shrink-0">
              warning
            </span>

            <div className="flex-1">
              <p className="font-semibold">
                Investment data notice
              </p>

              <p className="mt-1 text-sm">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadInvestmentData()
              }
              className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-bold transition hover:bg-amber-100"
            >
              Retry
            </button>
          </div>
        )}

        <PortfolioOverview
          stats={portfolioStats}
        />

        {myInvestmentAssets.length > 0 && (
          <section className="mb-10">
            <div className="mb-5">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#00366c]">
                My Investments
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Properties currently held in your investment portfolio.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {myInvestmentAssets.map(
                (asset) => (
                  <div
                    key={`${asset.id}-owned`}
                    className="rounded-[20px] border border-slate-200 bg-white p-5"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        Active
                      </span>

                      <span className="text-xs font-semibold text-slate-500">
                        {asset.tier}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#00366c]">
                      {asset.name}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {asset.location}
                    </p>

                    <div className="mt-4">
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        Price per share
                      </p>

                      <p className="mt-1 text-lg font-extrabold text-[#191c1e]">
                        {asset.sharePrice}
                      </p>
                    </div>
                  </div>
                ),
              )}
            </div>
          </section>
        )}

        {loading ? (
          <section className="mb-10">
            <div className="mb-5 h-8 w-64 animate-pulse rounded-lg bg-slate-200" />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-[390px] animate-pulse rounded-[20px] bg-slate-200"
                />
              ))}
            </div>
          </section>
        ) : assets.length > 0 ? (
          <FeaturedAssets
            assets={assets}
            onInvest={openInvestmentModal}
          />
        ) : (
          <section className="mb-10 rounded-[20px] border border-slate-200 bg-white p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
              <span className="material-symbols-outlined text-[30px]">
                real_estate_agent
              </span>
            </div>

            <h2 className="mt-4 text-xl font-extrabold text-[#00366c]">
              No fractional properties available
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
              There are currently no approved fractional investment properties available to display.
            </p>

            <button
              type="button"
              onClick={() => {
                window.location.href =
                  "/properties";
              }}
              className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#002b55]"
            >
              Browse Properties
            </button>
          </section>
        )}

        <MarketTrends
          data={fallbackMarketData}
          insight={defaultInsight}
          report={defaultReport}
          onDownloadReport={
            handleDownloadReport
          }
          downloadingReport={
            downloadingReport
          }
        />
      </div>

      {modal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeInvestmentModal();
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D4A017]">
                  Fractional Investment
                </p>

                <h2 className="mt-1 text-xl font-extrabold text-[#00366c]">
                  {modal.details
                    ?.property_title ||
                    modal.asset.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={
                  closeInvestmentModal
                }
                disabled={investing}
                aria-label="Close investment dialog"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-6 p-6">
              {investmentError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-[20px]">
                      error
                    </span>

                    <span>
                      {investmentError}
                    </span>
                  </div>
                </div>
              )}

              {investmentSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-[20px]">
                      check_circle
                    </span>

                    <span>
                      {investmentSuccess}
                    </span>
                  </div>
                </div>
              )}

              {propertyLoading ? (
                <div className="space-y-4">
                  <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
                </div>
              ) : modal.details ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#00366c] p-4 text-white">
                      <p className="text-xs text-blue-100/70">
                        Price per share
                      </p>

                      <p className="mt-1 text-xl font-extrabold">
                        {formatCurrency(
                          modal.details
                            .price_per_share,
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">
                        Available shares
                      </p>

                      <p className="mt-1 text-xl font-extrabold text-[#00366c]">
                        {formatNumber(
                          modal.details
                            .available_shares,
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">
                        Total shares
                      </p>

                      <p className="mt-1 font-bold text-slate-800">
                        {formatNumber(
                          modal.details
                            .total_shares,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">
                        Purchased
                      </p>

                      <p className="mt-1 font-bold text-slate-800">
                        {formatNumber(
                          modal.details
                            .purchased_shares,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">
                        Investors
                      </p>

                      <p className="mt-1 font-bold text-slate-800">
                        {formatNumber(
                          modal.details
                            .total_investors,
                        )}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-700">
                        Property sold
                      </span>

                      <span className="text-sm font-extrabold text-[#D4A017]">
                        {formatPercentage(
                          modal.details
                            .percentage_sold,
                        )}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#D4A017] to-[#B8860B]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              numeric(
                                modal.details
                                  .percentage_sold,
                              ),
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="investment-shares"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Number of shares
                    </label>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setShares(
                            Math.max(
                              1,
                              shares - 1,
                            ),
                          )
                        }
                        disabled={
                          investing ||
                          shares <= 1
                        }
                        className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl font-bold text-[#00366c] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        −
                      </button>

                      <input
                        id="investment-shares"
                        type="number"
                        min={1}
                        max={maxShares}
                        value={shares}
                        disabled={
                          investing ||
                          maxShares <= 0
                        }
                        onChange={(event) =>
                          handleSharesChange(
                            event.target.value,
                          )
                        }
                        className="h-12 min-w-0 flex-1 rounded-xl border border-slate-200 px-4 text-center text-lg font-bold outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShares(
                            Math.min(
                              maxShares,
                              shares + 1,
                            ),
                          )
                        }
                        disabled={
                          investing ||
                          maxShares <= 0 ||
                          shares >= maxShares
                        }
                        className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl font-bold text-[#00366c] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      Maximum available:{" "}
                      {formatNumber(
                        maxShares,
                      )}{" "}
                      shares
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#f7f9fc] p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        {formatNumber(
                          shares,
                        )}{" "}
                        {shares === 1
                          ? "share"
                          : "shares"}{" "}
                        ×{" "}
                        {formatCurrency(
                          modal.details
                            .price_per_share,
                        )}
                      </span>

                      <span className="text-xl font-extrabold text-[#00366c]">
                        {formatCurrency(
                          totalInvestment,
                        )}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void handleInvestment()
                    }
                    disabled={
                      investing ||
                      propertyLoading ||
                      maxShares <= 0
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4A017] to-[#B8860B] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {investing ? (
                      <>
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Processing Investment...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[20px]">
                          account_balance
                        </span>
                        Invest{" "}
                        {formatCurrency(
                          totalInvestment,
                        )}
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs leading-5 text-slate-400">
                    Your investment will be created using
                    the selected number of shares. Make sure
                    you have reviewed the property details
                    before proceeding.
                  </p>
                </>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <span className="material-symbols-outlined text-4xl text-slate-400">
                    info
                  </span>

                  <p className="mt-3 font-semibold text-slate-700">
                    Investment details unavailable
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    We could not retrieve the share information for this property.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      void openInvestmentModal(
                        modal.asset,
                      )
                    }
                    className="mt-4 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
