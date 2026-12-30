import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Filter,
  LandPlot,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  TrendingUp,
  Building2,
} from "lucide-react";
import api from "../../services/api";
import { fetchPropertyDetails } from "../../services/propertyDetailsApi";

type SearchFilter =
  | "All"
  | "Investment Properties"
  | "Under ₦50M"
  | "Verified";

interface PropertyImage {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
}

interface PropertyApiItem {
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
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  is_verified?: boolean;
  status?: string;
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
}

interface PropertyListMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface PropertyListData {
  data?: PropertyApiItem[];
  meta?: PropertyListMeta;
}

interface PropertyApiResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: PropertyListData | PropertyApiItem[];
    meta?: PropertyListMeta;
  } | PropertyListData | PropertyApiItem[];
  meta?: PropertyListMeta;
}

interface AiAssistantResponse {
  success: boolean;
  message?: string;
  data?: {
    response?: string;
  };
}

interface PropertyMatch {
  id: string;
  name: string;
  location: string;
  price: string;
  priceValue: number;
  size: string;
  grade: string;
  gradeValue: number;
  verification: string;
  description: string;
  visual: string;
  propertyType: string;
  category: string;
  isVerified: boolean;
  imageUrl?: string;
}

const FALLBACK_VISUALS = [
  "from-[#dceeff] via-[#eef6ff] to-[#d8e9fa]",
  "from-[#e9f0f8] via-[#f5f8fc] to-[#dce7f4]",
  "from-[#d8ebff] via-[#f1f7ff] to-[#e1edf9]",
];

const formatPrice = (
  price: string | number | undefined,
  currency = "NGN",
) => {
  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price ?? "").replace(/,/g, ""));

  if (!Number.isFinite(numericPrice)) {
    return "Price unavailable";
  }

  const formatted = new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 0,
  }).format(numericPrice);

  return currency === "NGN"
    ? `₦${formatted}`
    : `${currency || "NGN"} ${formatted}`;
};

const getNumericPrice = (
  price: string | number | undefined,
) => {
  const value =
    typeof price === "number"
      ? price
      : Number(String(price ?? "").replace(/,/g, ""));

  return Number.isFinite(value) ? value : 0;
};

const formatPropertyDescription = (
  property: PropertyApiItem,
) => {
  if (property.property_description?.trim()) {
    return property.property_description.trim();
  }

  const details = [
    property.property_type,
    property.property_category,
    property.availability_status,
  ].filter(Boolean);

  if (details.length > 0) {
    return details
      .map((item) =>
        String(item)
          .replace(/_/g, " ")
          .replace(/\b\w/g, (letter) => letter.toUpperCase()),
      )
      .join(" • ");
  }

  return "Approved property available through Heritage AI Smart Search.";
};

const mapProperty = (
  property: PropertyApiItem,
  index: number,
): PropertyMatch => {
  const priceValue = getNumericPrice(property.price);
  const isVerified = Boolean(property.is_verified);

  const location = [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter(Boolean)
    .filter(
      (value, position, values) =>
        values.indexOf(value) === position,
    )
    .join(", ");

  const propertyType = property.property_type || "Property";
  const category = property.property_category || "Property";

  const primaryImage =
    property.images?.find((image) => image.is_primary)?.image_url ||
    property.images?.find((image) => Boolean(image.image_url))
      ?.image_url;

  return {
    id: property.id,
    name: property.property_title || `${propertyType} Property`,
    location: location || "Location unavailable",
    price: formatPrice(property.price, property.currency),
    priceValue: priceValue / 1_000_000,
    size: propertyType,
    grade:
      category.toLowerCase() === "invest"
        ? "Investment Property"
        : "—",
    gradeValue: 0,
    verification: isVerified
      ? "DomyHeritage Verified"
      : "Verification not confirmed",
    description: formatPropertyDescription(property),
    visual: FALLBACK_VISUALS[index % FALLBACK_VISUALS.length],
    propertyType,
    category,
    isVerified,
    imageUrl: primaryImage,
  };
};

/**
 * Supports the documented API response:
 *
 * {
 *   success: true,
 *   data: {
 *     success: true,
 *     data: {
 *       data: [...],
 *       meta: { total, page, limit, total_pages }
 *     }
 *   }
 * }
 *
 * Also tolerates common variations without treating an empty
 * successful result as an unexpected response.
 */
const extractPropertyResults = (response: unknown): {
  items: PropertyApiItem[];
  meta?: PropertyListMeta;
} => {
  const isRecord = (
    value: unknown,
  ): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

  const root = isRecord(response) ? response : null;

  if (!root) {
    throw new Error(
      "The property service returned an invalid response.",
    );
  }

  const firstData = root.data;
  const firstLevel = isRecord(firstData) ? firstData : null;

  const secondData = firstLevel?.data;
  const secondLevel = isRecord(secondData) ? secondData : null;

  const thirdData = secondLevel?.data;
  const thirdLevel = isRecord(thirdData) ? thirdData : null;

  const candidates: unknown[] = [
    thirdLevel?.data,
    secondLevel?.data,
    secondData,
    firstLevel?.data,
    firstData,
    root.data,
  ];

  let items: PropertyApiItem[] | null = null;

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      items = candidate as PropertyApiItem[];
      break;
    }

    if (isRecord(candidate) && Array.isArray(candidate.data)) {
      items = candidate.data as PropertyApiItem[];
      break;
    }
  }

  if (!items) {
    const messageCandidates = [
      root.message,
      firstLevel?.message,
      secondLevel?.message,
      thirdLevel?.message,
    ];

    const serverMessage = messageCandidates.find(
      (value): value is string =>
        typeof value === "string" && value.trim().length > 0,
    );

    if (root.success === false || firstLevel?.success === false) {
      throw new Error(
        serverMessage || "The property service could not load properties.",
      );
    }

    throw new Error(
      serverMessage ||
        "The property service returned an unsupported response format.",
    );
  }

  const metaCandidates = [
    thirdLevel?.meta,
    secondLevel?.meta,
    firstLevel?.meta,
    root.meta,
  ];

  const meta = metaCandidates.find(
    (value): value is PropertyListMeta => isRecord(value),
  );

  return {
    items: items.filter(
      (item): item is PropertyApiItem =>
        isRecord(item) && typeof item.id === "string" && item.id.length > 0,
    ),
    meta,
  };
};

const PropertyVisual = ({
  property,
}: {
  property: PropertyMatch;
}) => {
  return (
    <div
      className={`relative flex h-52 items-center justify-center overflow-hidden rounded-[20px] bg-gradient-to-br ${property.visual}`}
    >
      {property.imageUrl ? (
        <img
          src={property.imageUrl}
          alt={property.name}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : null}

      <div
        className={`absolute inset-0 ${
          property.imageUrl ? "bg-[#00366c]/10" : ""
        }`}
      />

      <div className="absolute left-4 top-4 z-10 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#00366c] shadow-sm">
        Premium Property Opportunity
      </div>

      {!property.imageUrl && (
        <div className="relative z-10 flex h-24 w-24 items-center justify-center rounded-full bg-white/80 shadow-lg backdrop-blur-sm">
          {property.propertyType.toLowerCase().includes("land") ? (
            <LandPlot
              size={46}
              strokeWidth={1.5}
              className="text-[#00366c]"
            />
          ) : (
            <Building2
              size={46}
              strokeWidth={1.5}
              className="text-[#00366c]"
            />
          )}
        </div>
      )}

      <div className="absolute bottom-4 left-4 right-4 z-10 flex items-center justify-between gap-2">
        <span className="rounded-full bg-[#00366c]/95 px-3 py-1.5 text-[11px] font-semibold text-white">
          {property.grade !== "—" ? property.grade : property.propertyType}
        </span>

        <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#00366c] shadow-sm">
          <ShieldCheck size={13} />
          {property.verification}
        </span>
      </div>
    </div>
  );
};

const HeritageAISmartSearch = () => {
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] =
    useState<SearchFilter>("All");

  const [query, setQuery] = useState(
    "Find me land in Lekki for under ₦50 million.",
  );

  const [properties, setProperties] = useState<PropertyMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState<string | null>(
    null,
  );
  const [error, setError] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const aiRequestTimes = useRef<number[]>([]);
  const lastAiRequestAt = useRef(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [interpretedFilters, setInterpretedFilters] = useState<string[]>([
    "Lekki",
    "Under ₦50M",
    "Investment Properties",
    "Land",
  ]);

  const buildSearchParams = useCallback(
    (
      searchQuery: string,
      page = currentPage,
      filter = activeFilter,
    ) => {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", "10");
      params.set("order", "desc");
      params.set("sort", "newest");

      const normalizedQuery = searchQuery.toLowerCase();

      if (searchQuery.trim()) {
        params.set("search", searchQuery.trim());
      }

      if (normalizedQuery.includes("lekki")) {
        params.set("city", "Lekki");
      }

      if (
        normalizedQuery.includes("under 50") ||
        normalizedQuery.includes("below 50") ||
        normalizedQuery.includes("less than 50") ||
        filter === "Under ₦50M"
      ) {
        params.set("max_price", "50000000");
      }

      if (
        normalizedQuery.includes("land") ||
        normalizedQuery.includes("plot")
      ) {
        params.set("property_type", "Land");
      }

      if (filter === "Verified") {
        params.set("is_verified", "true");
      }

      if (filter === "Investment Properties") {
        params.set("category", "invest");
      }

      return params;
    },
    [activeFilter, currentPage],
  );

  const updateInterpretedFilters = (searchQuery: string) => {
    const normalized = searchQuery.toLowerCase();
    const filters: string[] = [];

    if (normalized.includes("lekki")) {
      filters.push("Lekki");
    }

    if (
      normalized.includes("under 50") ||
      normalized.includes("below 50") ||
      normalized.includes("less than 50")
    ) {
      filters.push("Under ₦50M");
    }

    if (
      normalized.includes("land") ||
      normalized.includes("plot")
    ) {
      filters.push("Land");
    }

    if (
      normalized.includes("investment") ||
      normalized.includes("grade")
    ) {
      filters.push("Investment Properties");
    }

    if (normalized.includes("verified")) {
      filters.push("Verified");
    }

    if (filters.length === 0) {
      filters.push("Smart Search");
    }

    setInterpretedFilters(filters);
  };

  const askHeritageAI = useCallback(async (searchQuery: string) => {
    const prompt = searchQuery.trim();

    if (!prompt) {
      setAiResponse("");
      setAiError("");
      return;
    }

    if (prompt.length > 4000) {
      setAiError("Your question must be 4,000 characters or fewer.");
      return;
    }

    const now = Date.now();
    const recentRequests = aiRequestTimes.current.filter(
      (timestamp) => now - timestamp < 60_000,
    );
    aiRequestTimes.current = recentRequests;

    if (
      lastAiRequestAt.current > 0 &&
      now - lastAiRequestAt.current < 2000
    ) {
      setAiError("Please wait at least 2 seconds before sending another AI request.");
      return;
    }

    if (recentRequests.length >= 15) {
      setAiError("You've reached the 15-requests-per-minute limit. Please try again shortly.");
      return;
    }

    lastAiRequestAt.current = now;
    aiRequestTimes.current = [...recentRequests, now];

    try {
      setAiLoading(true);
      setAiError("");

      const response = await api<AiAssistantResponse>(
        "/ai/assistant",
        {
          method: "POST",
          body: JSON.stringify({ prompt }),
        },
      );

      if (response?.success !== true) {
        throw new Error(
          response?.message || "Heritage AI could not answer your question.",
        );
      }

      const answer = response?.data?.response;

      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("Heritage AI returned an empty response. Please try again.");
      }

      setAiResponse(answer.trim());
    } catch (requestError) {
      const err =
        requestError && typeof requestError === "object"
          ? requestError as {
              status?: number;
              message?: string;
              data?: { message?: string };
            }
          : undefined;

      const status = err?.status;
      const message = err?.data?.message || err?.message;

      if (status === 400) {
        setAiError(message || "Please check your question and try again.");
      } else if (status === 401 || status === 403) {
        setAiError("Your session may have expired. Please sign in again.");
      } else if (status === 429) {
        setAiError(message || "Too many requests. Please wait before trying again.");
      } else if (status === 503) {
        setAiError(message || "Heritage AI is temporarily unavailable. Please try again shortly.");
      } else {
        setAiError(message || "Unable to reach Heritage AI. Please try again.");
      }

      setAiResponse("");
    } finally {
      setAiLoading(false);
    }
  }, []);

  const fetchProperties = useCallback(
    async (
      searchQuery = query,
      page = currentPage,
      filter = activeFilter,
      showInitialLoader = false,
    ) => {
      try {
        setError("");

        if (showInitialLoader || properties.length === 0) {
          setLoading(true);
        } else {
          setSearching(true);
        }

        updateInterpretedFilters(searchQuery);

        const params = buildSearchParams(
          searchQuery,
          page,
          filter,
        );

        const response = await api<PropertyApiResponse>(
          `/property/fetch-approve-property?${params.toString()}`,
        );

        const result = extractPropertyResults(response);

        const mappedProperties = result.items.map(
          (item, index) => mapProperty(item, index),
        );

        setProperties(mappedProperties);

        const pages = result.meta?.total_pages;

        setTotalPages(
          typeof pages === "number" && pages > 0
            ? pages
            : 1,
        );
      } catch (requestError) {
        console.error(
          "Heritage AI Smart Search failed:",
          requestError,
        );

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load property recommendations.",
        );

        setProperties([]);
        setTotalPages(1);
      } finally {
        setLoading(false);
        setSearching(false);
      }
    },
    [
      activeFilter,
      buildSearchParams,
      currentPage,
      properties.length,
      query,
    ],
  );

  useEffect(() => {
    void fetchProperties(
      query,
      1,
      activeFilter,
      true,
    );

    // Initial request only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProperties = useMemo(() => {
    return properties.filter((property) => {
      if (activeFilter === "Investment Properties") {
        return property.category.toLowerCase() === "invest";
      }

      if (activeFilter === "Verified") {
        return property.isVerified;
      }

      /*
       * Price filtering is performed by the API using max_price.
       * Do not filter the current page again in the frontend.
       */
      return true;
    });
  }, [activeFilter, properties]);

  const handleSearch = async () => {
    const searchQuery = query.trim();

    setCurrentPage(1);
    setAiResponse("");
    setAiError("");
    updateInterpretedFilters(searchQuery);

    await Promise.all([
      askHeritageAI(searchQuery),
      fetchProperties(
        searchQuery,
        1,
        activeFilter,
        false,
      ),
    ]);
  };

  const handleFilterChange = async (filter: SearchFilter) => {
    setActiveFilter(filter);
    setCurrentPage(1);
    setAiResponse("");

    await fetchProperties(
      query,
      1,
      filter,
      false,
    );
  };

  const handlePageChange = (page: number) => {
    if (
      page < 1 ||
      page > totalPages ||
      page === currentPage
    ) {
      return;
    }

    setCurrentPage(page);

    void fetchProperties(
      query,
      page,
      activeFilter,
      false,
    );
  };

  const handleViewDetails = async (propertyId: string) => {
    try {
      setLoadingDetails(propertyId);
      setError("");

      const response = await fetchPropertyDetails(propertyId);
      const property = response.data;

      if (!property?.id) {
        throw new Error(
          "Property details could not be found.",
        );
      }

      navigate(
        `/property-details/${encodeURIComponent(property.id)}`,
        {
          state: {
            property,
            source: "heritage-ai-smart-search",
          },
        },
      );
    } catch (requestError) {
      console.error(
        "Heritage AI property details failed:",
        requestError,
      );

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load property details.",
      );
    } finally {
      setLoadingDetails(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/search"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#00366c] transition hover:bg-slate-50"
              aria-label="Back to search"
            >
              <ArrowLeft size={19} />
            </Link>

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Bot size={21} />
              </div>

              <div>
                <p className="text-sm font-bold leading-tight text-[#00366c]">
                  Heritage AI™
                </p>

                <p className="text-[11px] text-slate-500">
                  Smart Property Search
                </p>
              </div>
            </div>
          </div>

          <Link
            to="/search"
            className="hidden items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 sm:flex"
          >
            <Filter size={16} />
            Search Filters
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <section className="mx-auto max-w-4xl text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-lg shadow-[#00366c]/10">
            <Bot size={28} />
          </div>

          <p className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-[#0b4d91]">
            AI-Powered Property Discovery
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
            Smart Search
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Tell Heritage AI what you are looking
            for in natural language and discover
            approved properties that match your
            preferences.
          </p>

          <div className="mt-6">
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91] hover:underline"
            >
              Refine preferences
              <TrendingUp size={15} />
            </Link>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-5xl">
          <div className="rounded-[20px] border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={20}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={query}
                  onChange={(event) =>
                    setQuery(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void handleSearch();
                    }
                  }}
                  placeholder="Describe the property you are looking for..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-12 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0b4d91] focus:bg-white focus:ring-2 focus:ring-[#0b4d91]/10"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={searching || aiLoading}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Search size={17} />

                {searching || aiLoading
                  ? "Searching..."
                  : "Search"}
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-[20px] border border-[#d9e8f7] bg-[#eef6ff] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-1 flex items-center gap-2 text-xs font-bold text-[#00366c]">
                <Bot size={15} />
                Heritage AI interpreted filters
              </div>

              {interpretedFilters.map((filter) => (
                <span
                  key={filter}
                  className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0b4d91] shadow-sm"
                >
                  {filter}
                </span>
              ))}
            </div>
          </div>

          {aiError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {aiError}
            </div>
          )}

          {aiResponse && (
            <div className="mt-4 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <Bot size={18} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#0b4d91]">
                    Heritage AI
                  </p>

                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {aiResponse}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4d91]">
                Heritage AI Recommendations
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#00366c]">
                Property Matches
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  "All",
                  "Investment Properties",
                  "Under ₦50M",
                  "Verified",
                ] as SearchFilter[]
              ).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => void handleFilterChange(filter)}
                  disabled={searching}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    activeFilter === filter
                      ? "bg-[#00366c] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#0b4d91] hover:text-[#0b4d91]"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm"
                >
                  <div className="h-52 animate-pulse bg-slate-100" />

                  <div className="space-y-3 p-5">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
                    <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-[20px] border border-red-100 bg-white p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <MessageCircle size={22} />
              </div>

              <h3 className="mt-4 text-base font-bold text-slate-900">
                Unable to load recommendations
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {error}
              </p>

              <button
                type="button"
                onClick={() =>
                  void fetchProperties(
                    query,
                    currentPage,
                    activeFilter,
                    true,
                  )
                }
                className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
              >
                Try Again
              </button>
            </div>
          ) : filteredProperties.length > 0 ? (
            <>
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredProperties.map((property) => (
                  <article
                    key={property.id}
                    className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <PropertyVisual property={property} />

                    <div className="p-5">
                      <h3 className="line-clamp-1 text-lg font-bold text-[#00366c]">
                        {property.name}
                      </h3>

                      <div className="mt-2 flex items-start gap-2 text-sm text-slate-500">
                        <MapPin
                          size={16}
                          className="mt-0.5 shrink-0 text-[#0b4d91]"
                        />

                        <span className="line-clamp-2">
                          {property.location}
                        </span>
                      </div>

                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                            Asking Price
                          </p>

                          <p className="mt-0.5 text-xl font-bold text-[#00366c]">
                            {property.price}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                            Type
                          </p>

                          <p className="mt-0.5 text-sm font-semibold text-slate-700">
                            {property.size}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                        {property.isVerified ? (
                          <CheckCircle2
                            size={15}
                            className="text-green-600"
                          />
                        ) : (
                          <ShieldCheck
                            size={15}
                            className="text-slate-400"
                          />
                        )}

                        <span>{property.verification}</span>
                      </div>

                      <p className="mt-3 line-clamp-2 text-sm leading-5 text-slate-500">
                        {property.description}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          void handleViewDetails(property.id)
                        }
                        disabled={loadingDetails === property.id}
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {loadingDetails === property.id
                          ? "Loading..."
                          : "View Details"}

                        {loadingDetails !== property.id && (
                          <ArrowLeft
                            size={16}
                            className="rotate-180"
                          />
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1 || searching}
                    onClick={() =>
                      handlePageChange(currentPage - 1)
                    }
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  <span className="rounded-xl bg-[#00366c] px-4 py-2 text-sm font-semibold text-white">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={
                      currentPage === totalPages || searching
                    }
                    onClick={() =>
                      handlePageChange(currentPage + 1)
                    }
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-[20px] border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#eef6ff] text-[#00366c]">
                <Search size={25} />
              </div>

              <h3 className="mt-4 text-lg font-bold text-[#00366c]">
                No matching properties found
              </h3>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                Try changing your search terms or removing one of
                the active filters to discover more approved
                properties.
              </p>

              <button
                type="button"
                onClick={async () => {
                  setActiveFilter("All");
                  setQuery("");
                  setCurrentPage(1);
                  setAiResponse("");

                  await fetchProperties("", 1, "All", true);
                }}
                className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
              >
                Clear Search
              </button>
            </div>
          )}
        </section>
      </main>

      <Link
        to="/ai-assistant"
        aria-label="Open Heritage AI assistant"
        className="fixed bottom-6 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-xl shadow-[#00366c]/20 transition hover:scale-105 hover:bg-[#0b4d91] sm:right-7"
      >
        <Bot size={24} />
      </Link>
    </div>
  );
};

export default HeritageAISmartSearch;
