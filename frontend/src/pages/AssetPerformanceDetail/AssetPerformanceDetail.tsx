import {
  ArrowLeft,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Loader2,
  MessageCircle,
  Send,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../services/api";

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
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

interface Investment {
  id?: string;
  property_id?: string;
  property_title?: string;
  total_shares?: number;
  purchased_shares?: number;
  available_shares?: number;
  price_per_share?: string | number;
  total_invested?: string | number;
  percentage_sold?: number;
}

interface TransactionProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: PropertyImage[];
}

interface TransactionEscrow {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: string | number;
}

interface ApiResponse<T> {
  success?: boolean;
  data?:
    | T
    | {
        data?: T;
        summary?: {
          total_investments?: number;
          total_invested?: number | string;
        };
      };
}

interface InvestmentListResponse {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: number | string;
  };
}

interface TransactionHistoryResponse {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

interface AskAiRequest {
  prompt: string;
}

interface AskAiResponse {
  success?: boolean;
  data?: {
    response?: string;
  };
}

function unwrapData<T>(
  response: ApiResponse<T>,
): T | undefined {
  if (response?.data === undefined) {
    return undefined;
  }

  const first = response.data;

  if (
    typeof first === "object" &&
    first !== null &&
    "data" in first
  ) {
    return (first as { data?: T }).data;
  }

  return first as T;
}

function unwrapInvestmentList(
  response: ApiResponse<InvestmentListResponse>,
): InvestmentListResponse {
  const data = response?.data;

  if (
    typeof data === "object" &&
    data !== null &&
    "data" in data
  ) {
    return data as InvestmentListResponse;
  }

  return {};
}

function unwrapTransactions(
  response: ApiResponse<TransactionHistoryResponse>,
): Transaction[] {
  const data = response?.data;

  if (
    typeof data === "object" &&
    data !== null &&
    "data" in data
  ) {
    return (data as TransactionHistoryResponse).data || [];
  }

  return [];
}

function formatMoney(
  value: string | number | undefined,
  currency = "NGN",
) {
  const numericValue =
    typeof value === "number"
      ? value
      : Number(value || 0);

  if (!Number.isFinite(numericValue)) {
    return "—";
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericValue);
  } catch {
    return `${currency} ${numericValue.toLocaleString()}`;
  }
}

function formatDate(value?: string) {
  if (!value) {
    return "Recently";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatStatus(value?: string) {
  if (!value) {
    return "Unknown";
  }

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AssetPerformanceDetail() {
  const navigate = useNavigate();

  const { id, propertyId } = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const selectedPropertyId = propertyId || id;

  const [property, setProperty] =
    useState<Property | null>(null);

  const [investment, setInvestment] =
    useState<Investment | null>(null);

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  /*
   * AI Assistant state.
   *
   * Backend contract:
   * POST /api/v1/ai/assistant
   *
   * Request:
   * {
   *   prompt: string
   * }
   *
   * Response:
   * {
   *   success: true,
   *   data: {
   *     response: string
   *   }
   * }
   */
  const [aiPrompt, setAiPrompt] =
    useState("");

  const [aiResponse, setAiResponse] =
    useState("");

  const [aiLoading, setAiLoading] =
    useState(false);

  const [aiError, setAiError] =
    useState("");

  useEffect(() => {
    let cancelled = false;

    const loadAssetData = async () => {
      setLoading(true);
      setError("");

      try {
        const investmentResponse =
          await api<
            ApiResponse<InvestmentListResponse>
          >("/investment/my-investments");

        if (cancelled) {
          return;
        }

        const investmentList =
          unwrapInvestmentList(
            investmentResponse,
          );

        const investments =
          investmentList.data || [];

        let currentInvestment =
          investments.find(
            (item) =>
              item.property_id ===
              selectedPropertyId,
          ) || null;

        if (
          !currentInvestment &&
          investments.length === 1
        ) {
          currentInvestment =
            investments[0];
        }

        if (currentInvestment) {
          setInvestment(currentInvestment);
        }

        const resolvedPropertyId =
          selectedPropertyId ||
          currentInvestment?.property_id;

        if (!resolvedPropertyId) {
          setError(
            "No property was selected for this performance detail.",
          );
          setLoading(false);
          return;
        }

        const [
          propertyResponse,
          investmentDetailResponse,
          transactionHistoryResponse,
          transactionStatsResponse,
        ] = await Promise.all([
          api<ApiResponse<Property>>(
            `/property/${encodeURIComponent(
              resolvedPropertyId,
            )}`,
          ),

          api<ApiResponse<Investment>>(
            `/investment/property/${encodeURIComponent(
              resolvedPropertyId,
            )}`,
          ),

          api<
            ApiResponse<TransactionHistoryResponse>
          >("/transaction/my-history"),

          api<TransactionStats>(
            "/transaction/stats/my-stat",
          ),
        ]);

        if (cancelled) {
          return;
        }

        const propertyData =
          unwrapData(propertyResponse);

        const investmentData =
          unwrapData(
            investmentDetailResponse,
          );

        const history =
          unwrapTransactions(
            transactionHistoryResponse,
          );

        if (propertyData) {
          setProperty(propertyData);
        }

        if (investmentData) {
          setInvestment((previous) => ({
            ...previous,
            ...investmentData,
          }));
        }

        setTransactions(history);

        if (
          transactionStatsResponse &&
          typeof transactionStatsResponse ===
            "object"
        ) {
          setTransactionStats(
            transactionStatsResponse,
          );
        }
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load asset performance.";

        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAssetData();

    return () => {
      cancelled = true;
    };
  }, [selectedPropertyId]);

  const propertyTransactions = useMemo(() => {
    if (!property?.id) {
      return transactions;
    }

    const matching = transactions.filter(
      (transaction) =>
        transaction.property_id === property.id ||
        transaction.property?.id === property.id,
    );

    return matching.length > 0
      ? matching
      : transactions;
  }, [property?.id, transactions]);

  const currentValue = useMemo(() => {
    if (
      investment?.purchased_shares !== undefined &&
      investment?.price_per_share !== undefined
    ) {
      const purchasedShares =
        Number(investment.purchased_shares);

      const pricePerShare =
        Number(investment.price_per_share);

      if (
        Number.isFinite(purchasedShares) &&
        Number.isFinite(pricePerShare)
      ) {
        return (
          purchasedShares *
          pricePerShare
        );
      }
    }

    if (property?.price !== undefined) {
      return Number(property.price);
    }

    return 0;
  }, [investment, property]);

  const totalInvested = useMemo(() => {
    if (
      investment?.total_invested !== undefined
    ) {
      return Number(
        investment.total_invested,
      );
    }

    return propertyTransactions.reduce(
      (total, transaction) =>
        total +
        Number(transaction.amount || 0),
      0,
    );
  }, [investment, propertyTransactions]);

  const chartValues = useMemo(() => {
    const amounts =
      propertyTransactions
        .slice()
        .reverse()
        .map((transaction) =>
          Number(transaction.amount || 0),
        )
        .filter(
          (amount) =>
            Number.isFinite(amount) &&
            amount > 0,
        );

    if (amounts.length >= 2) {
      return amounts.slice(-12);
    }

    if (currentValue > 0) {
      return [0, currentValue];
    }

    return [];
  }, [
    currentValue,
    propertyTransactions,
  ]);

  const chartHeights = useMemo(() => {
    if (chartValues.length === 0) {
      return [];
    }

    const max = Math.max(...chartValues);

    if (max <= 0) {
      return chartValues.map(() => 20);
    }

    return chartValues.map((value) =>
      Math.max(
        12,
        (value / max) * 100,
      ),
    );
  }, [chartValues]);

  const assetType =
    property?.property_type ||
    property?.property_category ||
    "Property";

  const location = [
    property?.city,
    property?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const availability =
    property?.availability_status ||
    property?.status ||
    "active";

  const riskLevel =
    investment?.percentage_sold !== undefined &&
    investment.percentage_sold >= 90
      ? "High"
      : investment?.percentage_sold !==
            undefined &&
          investment.percentage_sold >= 70
        ? "Medium"
        : "Low";

  const annualYield = "—";

  const holdingPeriod = property?.created_at
    ? (() => {
        const created = new Date(
          property.created_at,
        );

        const now = new Date();

        const years =
          (now.getTime() -
            created.getTime()) /
          (1000 *
            60 *
            60 *
            24 *
            365.25);

        return years >= 0
          ? `${years.toFixed(1)} yrs`
          : "—";
      })()
    : "—";

  const recentActivity =
    propertyTransactions
      .slice(0, 5)
      .map((transaction) => ({
        title:
          transaction.type ===
          "property_purchase"
            ? "Property transaction recorded"
            : `Transaction ${formatStatus(
                transaction.status,
              )}`,

        description:
          transaction.amount !== undefined
            ? `${formatMoney(
                transaction.amount,
                transaction.currency ||
                  "NGN",
              )} transaction recorded for this asset.`
            : "A transaction was recorded for this asset.",

        date: formatDate(
          transaction.created_at,
        ),
      }));

  /*
   * AI Assistant
   *
   * The backend expects only:
   * {
   *   prompt: string
   * }
   *
   * The assistant's server-side instructions/persona
   * remain on the backend.
   */
  const askAiAssistant = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const prompt = aiPrompt.trim();

    if (!prompt || aiLoading) {
      return;
    }

    setAiLoading(true);
    setAiError("");
    setAiResponse("");

    try {
      const response =
        await api<AskAiResponse>(
          "/ai/assistant",
          {
            method: "POST",
            body: JSON.stringify({
              prompt,
            } satisfies AskAiRequest),
          },
        );

      const answer =
        response?.data?.response;

      if (!answer) {
        throw new Error(
          "The AI Assistant returned no response.",
        );
      }

      setAiResponse(answer);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to contact the AI Assistant.";

      setAiError(message);
    } finally {
      setAiLoading(false);
    }
  };

  const askSuggestedQuestion = (
    question: string,
  ) => {
    setAiPrompt(question);
  };

  const backToPortfolio = () => {
    navigate("/asset-performance");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface px-4 py-6 text-on-surface sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />

            <p className="mt-4 text-sm font-medium text-on-surface-variant">
              Loading asset performance...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error && !property) {
    return (
      <div className="min-h-screen bg-surface px-4 py-6 text-on-surface sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <button
            type="button"
            onClick={backToPortfolio}
            className="mb-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to asset performance
          </button>

          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-8 text-center">
            <h1 className="text-xl font-bold">
              Unable to load asset
            </h1>

            <p className="mx-auto mt-2 max-w-lg text-sm text-on-surface-variant">
              {error}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface px-4 py-6 text-on-surface sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={backToPortfolio}
              className="mt-1 rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container"
              aria-label="Back to asset performance"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div>
              <p className="text-sm font-medium text-primary">
                Portfolio
              </p>

              <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
                Asset Performance Detail
              </h1>

              <p className="mt-1 max-w-2xl text-sm text-on-surface-variant md:text-base">
                Detailed performance, valuation,
                income, and historical activity for
                a selected heritage asset.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={backToPortfolio}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            Portfolio Overview
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Asset summary */}
        <section className="mb-6 rounded-2xl border border-outline-variant bg-surface-container-low p-5 shadow-sm">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary/10 text-primary">
                {property?.images?.[0] ? (
                  <img
                    src={
                      property.images[0]
                        .image_url ||
                      property.images[0].url
                    }
                    alt={
                      property.property_title ||
                      "Property"
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Building2 className="h-7 w-7" />
                )}
              </div>

              <div>
                <p className="text-lg font-bold">
                  {property?.property_title ||
                    "Heritage Residence"}
                </p>

                <p className="text-sm text-on-surface-variant">
                  {assetType} · Portfolio holding
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-secondary-container px-3 py-1.5 text-xs font-semibold text-on-secondary-container">
                {formatStatus(
                  property?.availability_status ||
                    "performing",
                )}
              </span>

              <span className="rounded-full bg-surface-container-high px-3 py-1.5 text-xs font-semibold text-on-surface-variant">
                {formatStatus(availability)}
              </span>

              {property?.is_verified && (
                <span className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                  Verified
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Metrics */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface-variant">
                Current Value
              </span>

              <CircleDollarSign className="h-5 w-5 text-primary" />
            </div>

            <p className="text-2xl font-bold">
              {currentValue > 0
                ? formatMoney(
                    currentValue,
                    property?.currency ||
                      "NGN",
                  )
                : "—"}
            </p>

            <p className="mt-1 text-sm font-medium text-primary">
              {investment?.percentage_sold !==
              undefined
                ? `${investment.percentage_sold}% sold`
                : "Current asset value"}
            </p>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface-variant">
                Annual Yield
              </span>

              <TrendingUp className="h-5 w-5 text-primary" />
            </div>

            <p className="text-2xl font-bold">
              {annualYield}
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              Not provided by available API
            </p>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface-variant">
                Net Income
              </span>

              <BarChart3 className="h-5 w-5 text-primary" />
            </div>

            <p className="text-2xl font-bold">
              {totalInvested > 0
                ? formatMoney(
                    totalInvested,
                    property?.currency ||
                      "NGN",
                  )
                : "—"}
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              Total available investment/transaction amount
            </p>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface-variant">
                Holding Period
              </span>

              <CalendarDays className="h-5 w-5 text-primary" />
            </div>

            <p className="text-2xl font-bold">
              {holdingPeriod}
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              Since asset record creation
            </p>
          </div>
        </section>

        {/* Performance */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-outline-variant bg-surface p-6 shadow-sm lg:col-span-2">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">
                  Performance Overview
                </h2>

                <p className="mt-1 text-sm text-on-surface-variant">
                  Transaction amount progression from
                  the available asset history.
                </p>
              </div>

              <span className="rounded-lg bg-surface-container px-3 py-2 text-xs font-semibold text-on-surface-variant">
                {propertyTransactions.length >
                0
                  ? `${propertyTransactions.length} Transactions`
                  : "No History"}
              </span>
            </div>

            {chartHeights.length > 0 ? (
              <div className="flex h-64 items-end gap-2 rounded-xl bg-surface-container-low p-5 sm:gap-3">
                {chartHeights.map(
                  (height, index) => (
                    <div
                      key={`${height}-${index}`}
                      className="flex h-full flex-1 items-end"
                    >
                      <div
                        className="w-full rounded-t-lg bg-primary transition-opacity hover:opacity-80"
                        style={{
                          height: `${height}%`,
                        }}
                        title={
                          chartValues[index] !==
                          undefined
                            ? formatMoney(
                                chartValues[
                                  index
                                ],
                                property?.currency ||
                                  "NGN",
                              )
                            : undefined
                        }
                      />
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl bg-surface-container-low p-5 text-center">
                <div>
                  <BarChart3 className="mx-auto h-8 w-8 text-on-surface-variant" />

                  <p className="mt-3 text-sm font-semibold">
                    No performance history available
                  </p>

                  <p className="mt-1 text-sm text-on-surface-variant">
                    The available APIs do not
                    currently provide historical
                    valuation data for this asset.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-bold">
              Asset Information
            </h2>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-on-surface-variant">
                  Asset Type
                </span>

                <span className="text-right text-sm font-semibold">
                  {assetType}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-on-surface-variant">
                  Occupancy
                </span>

                <span className="text-right text-sm font-semibold">
                  {property?.availability_status
                    ? formatStatus(
                        property.availability_status,
                      )
                    : "—"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-on-surface-variant">
                  Location
                </span>

                <span className="text-right text-sm font-semibold">
                  {location || "—"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-on-surface-variant">
                  Risk Level
                </span>

                <span className="text-sm font-semibold text-primary">
                  {riskLevel}
                </span>
              </div>

              {property?.bedrooms !==
                undefined && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-on-surface-variant">
                    Bedrooms
                  </span>

                  <span className="text-sm font-semibold">
                    {property.bedrooms}
                  </span>
                </div>
              )}

              {property?.bathrooms !==
                undefined && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-on-surface-variant">
                    Bathrooms
                  </span>

                  <span className="text-sm font-semibold">
                    {property.bathrooms}
                  </span>
                </div>
              )}

              {investment?.purchased_shares !==
                undefined && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-on-surface-variant">
                    Purchased Shares
                  </span>

                  <span className="text-sm font-semibold">
                    {investment.purchased_shares.toLocaleString()}
                  </span>
                </div>
              )}

              {investment?.total_shares !==
                undefined && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-on-surface-variant">
                    Total Shares
                  </span>

                  <span className="text-sm font-semibold">
                    {investment.total_shares.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Transaction statistics */}
        {transactionStats && (
          <section className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                Transactions
              </p>

              <p className="mt-1 text-xl font-bold">
                {transactionStats.total_transactions ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                Completed
              </p>

              <p className="mt-1 text-xl font-bold">
                {transactionStats.completed ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                Pending
              </p>

              <p className="mt-1 text-xl font-bold">
                {transactionStats.pending ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                In Escrow
              </p>

              <p className="mt-1 text-xl font-bold">
                {transactionStats.in_escrow ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                Disputed
              </p>

              <p className="mt-1 text-xl font-bold">
                {transactionStats.disputed ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
              <p className="text-xs text-on-surface-variant">
                Total Spent
              </p>

              <p className="mt-1 text-lg font-bold">
                {transactionStats.total_amount_spent !==
                undefined
                  ? formatMoney(
                      transactionStats.total_amount_spent,
                      property?.currency ||
                        "NGN",
                    )
                  : "—"}
              </p>
            </div>
          </section>
        )}

        {/* AI Assistant */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-sm">
          <div className="border-b border-outline-variant bg-surface-container-low p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MessageCircle className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-lg font-bold">
                  DomyHeritage AI Assistant
                </h2>

                <p className="mt-1 text-sm text-on-surface-variant">
                  Ask questions about this property,
                  available listings, pricing,
                  availability, bedrooms, location,
                  and other DomyHeritage property
                  information.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {aiResponse && (
              <div className="mb-5 rounded-2xl bg-primary/5 p-5">
                <div className="mb-2 flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-primary" />

                  <span className="text-sm font-bold text-primary">
                    AI Assistant
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-6 text-on-surface">
                  {aiResponse}
                </p>
              </div>
            )}

            {aiError && (
              <div className="mb-5 rounded-xl border border-error/30 bg-error/5 p-4">
                <p className="text-sm font-medium text-error">
                  {aiError}
                </p>
              </div>
            )}

            <div className="mb-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  askSuggestedQuestion(
                    property?.property_title
                      ? `Tell me more about ${property.property_title}.`
                      : "Tell me more about this property.",
                  )
                }
                className="rounded-full bg-surface-container px-4 py-2 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                Tell me about this property
              </button>

              <button
                type="button"
                onClick={() =>
                  askSuggestedQuestion(
                    "What properties are available in this area?",
                  )
                }
                className="rounded-full bg-surface-container px-4 py-2 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                Available properties
              </button>

              <button
                type="button"
                onClick={() =>
                  askSuggestedQuestion(
                    "What should I know about the pricing of properties like this?",
                  )
                }
                className="rounded-full bg-surface-container px-4 py-2 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                Ask about pricing
              </button>
            </div>

            <form
              onSubmit={askAiAssistant}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="text"
                value={aiPrompt}
                onChange={(event) =>
                  setAiPrompt(event.target.value)
                }
                placeholder="Ask the DomyHeritage AI Assistant..."
                disabled={aiLoading}
                className="min-w-0 flex-1 rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Ask DomyHeritage AI Assistant"
              />

              <button
                type="submit"
                disabled={
                  aiLoading ||
                  !aiPrompt.trim()
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Asking...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Ask AI
                  </>
                )}
              </button>
            </form>

            <p className="mt-3 text-xs text-on-surface-variant">
              The assistant uses the DomyHeritage
              property data available to the backend
              when answering property-related questions.
            </p>
          </div>
        </section>

        {/* Recent activity */}
        <section className="mt-6 rounded-2xl border border-outline-variant bg-surface p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold">
              Recent Performance Activity
            </h2>

            <p className="mt-1 text-sm text-on-surface-variant">
              Recent transactions and events
              available for this asset.
            </p>
          </div>

          {recentActivity.length > 0 ? (
            <div className="divide-y divide-outline-variant">
              {recentActivity.map(
                (activity, index) => (
                  <div
                    key={`${activity.title}-${index}`}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold">
                        {activity.title}
                      </p>

                      <p className="text-sm text-on-surface-variant">
                        {activity.description}
                      </p>
                    </div>

                    <span className="text-xs font-medium text-on-surface-variant">
                      {activity.date}
                    </span>
                  </div>
                ),
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-surface-container-low p-6 text-center">
              <p className="text-sm font-semibold">
                No recent activity
              </p>

              <p className="mt-1 text-sm text-on-surface-variant">
                No transaction history is
                currently available for this
                asset.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
