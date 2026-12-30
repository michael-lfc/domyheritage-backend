import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Heart,
  LoaderCircle,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { fetchApprovedProperties } from "../ExploreProperties/propertyApi";

interface PropertyDetails {
  id: string;
  property_title?: string;
  title?: string;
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
  outdoor_recreation_spaces?: string[];
  power_security?: string[];
  parking_accessibility?: string[];
  connectivity_entertainment?: string[];
  others?: string[];
  images?: unknown[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
  price_per_sqm?: string | number;
  projected_yield?: string | number;
  rental_yield?: string | number;
  total_area?: string | number;
  area?: string | number;
  property_size?: string | number;
  land_size?: string | number;
  heritage_trust_score?: number;
  trust_score?: number;
}

interface ComparisonProperty {
  id: string;
  name: string;
  type: string;
  category: string;
  price: number | null;
  currency: string;
  pricePerSqm: number | null;
  projectedYield: number | null;
  area: number | null;
  beds: number | null;
  baths: number | null;
  parking: number | null;
  amenities: string[];
  trustScore: number | null;
  verified: boolean;
  image: string;
  location: string;
  description: string;
  rating: number | null;
  views: number | null;
  availability: string;
  createdAt: string;
}

interface ApiResult {
  properties: PropertyDetails[];
  total: number | null;
  totalPages: number | null;
}

const STORAGE_KEY = "domyheritage_compare_property_ids";
const MAX_COMPARISON = 4;
const PAGE_SIZE = 100;

function asRecord(
  value: unknown,
): Record<string, unknown> | null {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function readNumber(
  value: unknown,
): number | null {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  if (typeof value === "string" && !value.trim()) {
    return null;
  }

  const parsed =
    typeof value === "number"
      ? value
      : Number(value.replace(/,/g, "").replace(/[^\d.-]/g, ""));

  return Number.isFinite(parsed) ? parsed : null;
}

function readText(
  ...values: unknown[]
): string {
  for (const value of values) {
    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return "";
}

function extractPropertyRows(
  response: unknown,
): PropertyDetails[] {
  const visited = new Set<unknown>();
  const arrays: unknown[][] = [];

  function inspect(value: unknown, depth = 0): void {
    if (
      value === null ||
      value === undefined ||
      depth > 6 ||
      visited.has(value)
    ) {
      return;
    }

    if (
      typeof value === "object" ||
      Array.isArray(value)
    ) {
      visited.add(value);
    }

    if (Array.isArray(value)) {
      if (
        value.length === 0 ||
        value.some(
          (entry) =>
            asRecord(entry)?.id !== undefined ||
            asRecord(entry)?.property_id !== undefined,
        )
      ) {
        arrays.push(value);
      }

      return;
    }

    const record = asRecord(value);

    if (!record) {
      return;
    }

    for (const key of [
      "data",
      "properties",
      "items",
      "results",
    ]) {
      if (record[key] !== undefined) {
        inspect(record[key], depth + 1);
      }
    }
  }

  inspect(response);

  const rows =
    arrays.find((array) =>
      array.some((entry) => {
        const item = asRecord(entry);

        return Boolean(
          item?.id ??
          item?.property_id ??
          item?.propertyId,
        );
      }),
    ) ?? [];

  const seen = new Set<string>();

  return rows.flatMap((row) => {
    const item = asRecord(row);

    if (!item) {
      return [];
    }

    const rawId =
      item.id ??
      item.property_id ??
      item.propertyId;

    if (
      rawId === undefined ||
      rawId === null ||
      String(rawId).trim() === ""
    ) {
      return [];
    }

    const id = String(rawId).trim();

    if (seen.has(id)) {
      return [];
    }

    seen.add(id);

    return [
      {
        ...item,
        id,
        property_title: readText(
          item.property_title,
          item.title,
          item.name,
        ),
        property_type: readText(
          item.property_type,
          item.type,
        ),
        property_category: readText(
          item.property_category,
          item.category,
        ),
        currency: readText(item.currency, "NGN"),
        images: asArray(item.images) ?? [],
        amenities: asArray(item.amenities) ?? [],
      } as unknown as PropertyDetails,
    ];
  });
}

function extractPagination(
  response: unknown,
): {
  total: number | null;
  totalPages: number | null;
} {
  let current: unknown = response;
  let meta: Record<string, unknown> | null = null;

  for (let depth = 0; depth < 6; depth += 1) {
    const record = asRecord(current);

    if (!record) {
      break;
    }

    if (asRecord(record.meta)) {
      meta = asRecord(record.meta);
      break;
    }

    current = record.data;
  }

  if (!meta) {
    return {
      total: null,
      totalPages: null,
    };
  }

  return {
    total: readNumber(meta.total),
    totalPages: readNumber(
      meta.total_pages ?? meta.totalPages,
    ),
  };
}

function extractApiError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  const record = asRecord(error);
  const response = asRecord(record?.response);
  const data = asRecord(response?.data);

  return readText(
    data?.message,
    data?.error,
    record?.message,
    "Unable to load properties. Please try again.",
  );
}

function getImageUrl(images?: unknown[]): string {
  if (!images?.length) {
    return "";
  }

  const primaryImage =
    images.find((image) => {
      const record = asRecord(image);

      return (
        record?.is_primary === true ||
        record?.isPrimary === true
      );
    }) ?? images[0];

  if (typeof primaryImage === "string") {
    return primaryImage;
  }

  const record = asRecord(primaryImage);

  return readText(
    record?.image_url,
    record?.url,
    record?.image,
    record?.path,
    record?.src,
  );
}

function getAmenityName(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  const item = asRecord(value);

  return readText(
    item?.name,
    item?.title,
    item?.label,
    item?.amenity_name,
  );
}

function getAllAmenities(
  property: PropertyDetails,
): string[] {
  const groups = [
    property.amenities,
    property.interior_features,
    property.outdoor_recreation_spaces,
    property.power_security,
    property.parking_accessibility,
    property.connectivity_entertainment,
    property.others,
  ];

  return Array.from(
    new Set(
      groups
        .flatMap((group) => group ?? [])
        .map(getAmenityName)
        .filter(Boolean),
    ),
  );
}

function getPropertyArea(
  property: PropertyDetails,
): number | null {
  const explicitArea =
    readNumber(property.total_area) ??
    readNumber(property.area) ??
    readNumber(property.property_size);

  if (explicitArea !== null) {
    return explicitArea;
  }

  const landSize = readText(property.land_size);
  const match = landSize.match(/[\d,.]+/);

  if (!match) {
    return null;
  }

  const parsed = Number(match[0].replace(/,/g, ""));

  return Number.isFinite(parsed) ? parsed : null;
}

function mapProperty(
  property: PropertyDetails,
): ComparisonProperty {
  const address = [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter(Boolean)
    .join(", ");

  const rawTrust =
    readNumber(property.heritage_trust_score) ??
    readNumber(property.trust_score);

  return {
    id: property.id,
    name:
      readText(property.property_title, property.title) ||
      "Untitled Property",
    type: property.property_type || "Not specified",
    category:
      property.property_category || "Not specified",
    price: readNumber(property.price),
    currency: property.currency || "NGN",
    pricePerSqm: readNumber(property.price_per_sqm),
    projectedYield:
      readNumber(property.projected_yield) ??
      readNumber(property.rental_yield),
    area: getPropertyArea(property),
    beds: readNumber(property.bedrooms),
    baths: readNumber(property.bathrooms),
    parking: readNumber(property.parking_spaces),
    amenities: getAllAmenities(property),
    trustScore:
      rawTrust !== null
        ? Math.min(100, Math.max(0, rawTrust))
        : null,
    verified: property.is_verified === true,
    image: getImageUrl(property.images),
    location: address || "Location unavailable",
    description:
      property.property_description ||
      "No property description is available.",
    rating: readNumber(property.avg_rating),
    views: readNumber(property.view_count),
    availability:
      property.availability_status || "Not specified",
    createdAt: property.created_at || "",
  };
}

function formatPrice(
  price: number | null,
  currency: string,
): string {
  if (price === null || price < 0) {
    return "Not available";
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency:
        /^[A-Z]{3}$/.test(currency)
          ? currency
          : "NGN",
      maximumFractionDigits: 0,
    }).format(price);
  } catch {
    return `${currency} ${price.toLocaleString()}`;
  }
}

function formatNumber(
  value: number | null,
  suffix = "",
): string {
  return value === null
    ? "Not available"
    : `${value.toLocaleString()}${suffix}`;
}

function formatDate(value: string): string {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function persistIds(ids: string[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids),
    );
  } catch {
    // Comparison remains functional when storage is unavailable.
  }
}

function getInitialIds(
  params: URLSearchParams,
): string[] {
  const queryIds = params
    .getAll("ids")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  return Array.from(
    new Set(queryIds),
  ).slice(0, MAX_COMPARISON);
}

async function loadPropertyPage(
  page: number,
): Promise<ApiResult> {
  const fetcher = fetchApprovedProperties as unknown as (
    params?: Record<string, string | number>,
  ) => Promise<unknown>;

  let response: unknown;

  if (fetcher.length > 0) {
    response = await fetcher({
      page,
      limit: PAGE_SIZE,
    });
  } else {
    response = await fetcher();
  }

  const pagination = extractPagination(response);

  return {
    properties: extractPropertyRows(response),
    total: pagination.total,
    totalPages: pagination.totalPages,
  };
}

const CompareProperties = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [selectedIds, setSelectedIds] = useState<string[]>(
    () => getInitialIds(searchParams),
  );
  const [catalog, setCatalog] = useState<PropertyDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [showPicker, setShowPicker] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCatalog() {
      setLoading(true);
      setError("");

      try {
        const firstPage = await loadPropertyPage(1);

        if (cancelled) {
          return;
        }

        let allProperties = [...firstPage.properties];

        const pageCount = Math.min(
          Math.max(firstPage.totalPages ?? 1, 1),
          5,
        );

        if (pageCount > 1) {
          const remainingPages = await Promise.all(
            Array.from(
              { length: pageCount - 1 },
              (_, index) => loadPropertyPage(index + 2),
            ),
          );

          if (cancelled) {
            return;
          }

          allProperties = [
            ...allProperties,
            ...remainingPages.flatMap(
              (result) => result.properties,
            ),
          ];
        }

        const unique = new Map<string, PropertyDetails>();

        allProperties.forEach((property) => {
          if (!unique.has(property.id)) {
            unique.set(property.id, property);
          }
        });

        const properties = Array.from(unique.values());

        setCatalog(properties);

        if (properties.length === 0) {
          setError(
            "The property API returned no listings. Try refreshing or check the API response.",
          );
        }
      } catch (requestError) {
        if (!cancelled) {
          setCatalog([]);
          setError(extractApiError(requestError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadCatalog();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    persistIds(selectedIds);

    const params = new URLSearchParams();

    selectedIds.forEach((id) => {
      params.append("ids", id);
    });

    const query = params.toString();
    const nextUrl = query
      ? `/compare-properties?${query}`
      : "/compare-properties";

    if (
      `${window.location.pathname}${window.location.search}` !==
      nextUrl
    ) {
      navigate(nextUrl, { replace: true });
    }
  }, [selectedIds, navigate]);

  const selectedProperties = useMemo(() => {
    const byId = new Map(
      catalog.map((property) => [
        property.id,
        property,
      ]),
    );

    return selectedIds
      .map((id) => byId.get(id))
      .filter(
        (property): property is PropertyDetails =>
          Boolean(property),
      )
      .map(mapProperty);
  }, [catalog, selectedIds]);

  const selectedPropertyIds = useMemo(
    () => new Set(selectedIds),
    [selectedIds],
  );

  const filteredProperties = useMemo(() => {
    let results = catalog.filter((property) => {
      const title = readText(
        property.property_title,
        property.title,
      );

      const location = [
        property.address,
        property.city,
        property.state,
        property.country,
      ]
        .filter(Boolean)
        .join(" ");

      const matchesSearch =
        !search.trim() ||
        `${title} ${location} ${property.property_type ?? ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());

      const matchesCategory =
        categoryFilter === "all" ||
        property.property_category === categoryFilter;

      return matchesSearch && matchesCategory;
    });

    results = [...results];

    if (sortBy === "price_asc") {
      results.sort(
        (a, b) =>
          (readNumber(a.price) ?? Infinity) -
          (readNumber(b.price) ?? Infinity),
      );
    } else if (sortBy === "price_desc") {
      results.sort(
        (a, b) =>
          (readNumber(b.price) ?? -Infinity) -
          (readNumber(a.price) ?? -Infinity),
      );
    } else if (sortBy === "name") {
      results.sort((a, b) =>
        readText(a.property_title, a.title).localeCompare(
          readText(b.property_title, b.title),
        ),
      );
    } else {
      results.sort((a, b) => {
        const dateA = Date.parse(a.created_at || "");
        const dateB = Date.parse(b.created_at || "");

        return (
          (Number.isNaN(dateB) ? 0 : dateB) -
          (Number.isNaN(dateA) ? 0 : dateA)
        );
      });
    }

    return results;
  }, [catalog, search, categoryFilter, sortBy]);

  const addProperty = useCallback(
    (id: string) => {
      setSelectedIds((current) => {
        if (current.includes(id)) {
          return current;
        }

        if (current.length >= MAX_COMPARISON) {
          setShareMessage(
            "You can compare a maximum of four properties.",
          );
          return current;
        }

        setShareMessage("");

        return [...current, id];
      });
    },
    [],
  );

  const removeProperty = useCallback((id: string) => {
    setSelectedIds((current) =>
      current.filter((propertyId) => propertyId !== id),
    );
  }, []);

  const clearComparison = () => {
    setSelectedIds([]);
    setShareMessage("");
  };

  const handleShare = async () => {
    if (selectedIds.length === 0) {
      setShareMessage("Select at least one property first.");
      return;
    }

    const params = new URLSearchParams();

    selectedIds.forEach((id) => {
      params.append("ids", id);
    });

    const shareUrl =
      `${window.location.origin}/compare-properties?${params.toString()}`;

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: "Compare Properties | DomyHeritage",
          text: "Compare these property listings on DomyHeritage.",
          url: shareUrl,
        });

        setShareMessage("Comparison shared.");
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareMessage("Comparison link copied.");
        return;
      }

      window.prompt("Copy your comparison link:", shareUrl);
    } catch (shareError) {
      if (
        shareError instanceof Error &&
        shareError.name === "AbortError"
      ) {
        return;
      }

      setShareMessage(
        "Unable to share automatically. Try copying the page URL.",
      );
    }
  };

  const viewProperty = (id: string) => {
    navigate(
      `/property-details/${encodeURIComponent(id)}`,
    );
  };

  const bestProperty = useMemo(() => {
    const scored = selectedProperties.filter(
      (property) => property.trustScore !== null,
    );

    if (scored.length === 0) {
      return null;
    }

    return scored.reduce((best, property) =>
      (property.trustScore ?? 0) >
      (best.trustScore ?? 0)
        ? property
        : best,
    );
  }, [selectedProperties]);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-800">
      <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:text-[#0b4d91]"
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <header className="mb-8 overflow-hidden rounded-[24px] bg-[#00366c] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90">
                <SlidersHorizontal size={14} />
                PROPERTY COMPARISON
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
                Find the property that fits you.
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                Compare prices, locations, features and
                verification details side by side before
                making your next property decision.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                <p className="text-xs text-blue-100">
                  Selected
                </p>
                <p className="mt-1 text-3xl font-bold">
                  {selectedIds.length}
                  <span className="ml-1 text-base font-medium text-blue-100">
                    /4
                  </span>
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                <p className="text-xs text-blue-100">
                  Available
                </p>
                <p className="mt-1 text-3xl font-bold">
                  {catalog.length}
                </p>
              </div>
            </div>
          </div>
        </header>

        <section className="mb-6 rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#00366c]">
                Choose properties to compare
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select up to four listings. No property ID
                is required to get started.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowPicker((value) => !value)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
              >
                <Plus size={16} />
                {showPicker ? "Hide listings" : "Add properties"}
                <ChevronDown
                  size={15}
                  className={
                    showPicker ? "rotate-180" : ""
                  }
                />
              </button>

              <button
                type="button"
                onClick={handleShare}
                disabled={selectedIds.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Share2 size={16} />
                Share
              </button>
            </div>
          </div>

          {shareMessage && (
            <p
              role="status"
              className="mt-3 text-sm font-medium text-[#0b4d91]"
            >
              {shareMessage}
            </p>
          )}

          {selectedIds.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {selectedIds.map((id) => {
                const property = catalog.find(
                  (item) => item.id === id,
                );

                return (
                  <span
                    key={id}
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-blue-100 bg-blue-50 py-1.5 pl-3 pr-1.5 text-xs font-semibold text-[#00366c]"
                  >
                    <span className="max-w-[220px] truncate">
                      {property
                        ? readText(
                            property.property_title,
                            property.title,
                          ) || "Untitled Property"
                        : "Loading property…"}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${property?.property_title ?? "property"} from comparison`}
                      onClick={() => removeProperty(id)}
                      className="rounded-full p-1 transition hover:bg-blue-100"
                    >
                      <X size={13} />
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                onClick={clearComparison}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-red-600"
              >
                Clear all
              </button>
            </div>
          )}
        </section>

        {showPicker && (
          <section className="mb-8">
            <div className="mb-4 flex flex-col gap-3 md:flex-row">
              <label className="relative block flex-1">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search by property name, location or type..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <span className="text-xs font-semibold text-slate-500">
                  Category
                </span>
                <select
                  value={categoryFilter}
                  onChange={(event) =>
                    setCategoryFilter(event.target.value)
                  }
                  className="max-w-[160px] bg-transparent py-3 text-sm font-medium outline-none"
                >
                  <option value="all">All categories</option>
                  <option value="buy">Buy</option>
                  <option value="lease">Lease</option>
                  <option value="rent">Rent</option>
                  <option value="shortlet">Shortlet</option>
                  <option value="invest">Invest</option>
                </select>
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <span className="text-xs font-semibold text-slate-500">
                  Sort
                </span>
                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value)
                  }
                  className="bg-transparent py-3 text-sm font-medium outline-none"
                >
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="name">Name</option>
                </select>
              </label>
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center rounded-[20px] border border-slate-200 bg-white">
                <div className="text-center">
                  <LoaderCircle
                    size={32}
                    className="mx-auto animate-spin text-[#00366c]"
                  />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    Loading approved properties...
                  </p>
                </div>
              </div>
            ) : error && catalog.length === 0 ? (
              <div className="rounded-[20px] border border-red-200 bg-white p-6 text-center">
                <p className="font-semibold text-slate-800">
                  Unable to load properties
                </p>
                <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setRefreshKey((value) => value + 1)
                  }
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <RefreshCw size={15} />
                  Try again
                </button>
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="rounded-[20px] border border-slate-200 bg-white p-8 text-center">
                <Search
                  size={30}
                  className="mx-auto text-slate-300"
                />
                <p className="mt-3 font-semibold text-slate-800">
                  No matching properties
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Try another search term or category.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm text-slate-500">
                    {filteredProperties.length} listing
                    {filteredProperties.length === 1 ? "" : "s"}
                    {" "}found
                  </p>
                  <p className="text-xs font-medium text-slate-400">
                    {selectedIds.length}/{MAX_COMPARISON} selected
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProperties.map((property) => {
                    const selected =
                      selectedPropertyIds.has(property.id);

                    const disabled =
                      !selected &&
                      selectedIds.length >= MAX_COMPARISON;

                    const image = getImageUrl(
                      property.images,
                    );

                    return (
                      <article
                        key={property.id}
                        className={`overflow-hidden rounded-[20px] border bg-white transition ${
                          selected
                            ? "border-[#00366c] ring-2 ring-[#00366c]/10"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="relative h-48 bg-slate-100">
                          {image ? (
                            <img
                              src={image}
                              alt={
                                property.property_title ||
                                "Property"
                              }
                              loading="lazy"
                              className="h-full w-full object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display =
                                  "none";
                              }}
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-sm text-slate-400">
                              Property image unavailable
                            </div>
                          )}

                          {property.is_verified === true && (
                            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm">
                              <ShieldCheck size={14} />
                              Verified
                            </span>
                          )}

                          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1.5 text-xs font-semibold capitalize text-[#00366c] shadow-sm">
                            {property.property_category ||
                              "Property"}
                          </span>
                        </div>

                        <div className="p-4">
                          <p className="text-lg font-bold text-[#00366c]">
                            {formatPrice(
                              readNumber(property.price),
                              property.currency || "NGN",
                            )}
                          </p>

                          <h3 className="mt-2 line-clamp-2 min-h-12 text-base font-bold text-slate-900">
                            {readText(
                              property.property_title,
                              property.title,
                            ) || "Untitled Property"}
                          </h3>

                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                            <MapPin
                              size={15}
                              className="mt-0.5 shrink-0"
                            />
                            <span>
                              {[
                                property.city,
                                property.state,
                                property.country,
                              ]
                                .filter(Boolean)
                                .join(", ") ||
                                "Location unavailable"}
                            </span>
                          </p>

                          <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                            <span>
                              <strong className="text-slate-900">
                                {property.bedrooms ?? "—"}
                              </strong>{" "}
                              beds
                            </span>
                            <span>
                              <strong className="text-slate-900">
                                {property.bathrooms ?? "—"}
                              </strong>{" "}
                              baths
                            </span>
                            <span className="capitalize">
                              {property.property_type ||
                                "Type unavailable"}
                            </span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                selected
                                  ? removeProperty(property.id)
                                  : addProperty(property.id)
                              }
                              disabled={disabled}
                              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                selected
                                  ? "border border-[#00366c] bg-blue-50 text-[#00366c]"
                                  : "bg-[#00366c] text-white hover:bg-[#0b4d91]"
                              }`}
                            >
                              {selected ? (
                                <>
                                  <Check size={15} />
                                  Selected
                                </>
                              ) : (
                                <>
                                  <Plus size={15} />
                                  Compare
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                viewProperty(property.id)
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Details
                              <ExternalLink size={14} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        <section className="mb-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#00366c] sm:text-2xl">
                Side-by-side comparison
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review the details of your selected listings.
              </p>
            </div>

            {selectedProperties.length > 0 && (
              <span className="text-xs font-medium text-slate-500">
                {selectedProperties.length} of {MAX_COMPARISON} properties
              </span>
            )}
          </div>

          {selectedProperties.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#00366c]">
                <SlidersHorizontal size={26} />
              </div>

              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Your comparison starts here
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Browse the approved listings above and select
                the properties you want to evaluate. Your
                selections will appear here automatically.
              </p>

              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                Browse properties
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[20px] border border-slate-200 bg-white shadow-sm">
              <div
                className="min-w-[760px]"
                style={{
                  minWidth: `${240 + selectedProperties.length * 230}px`,
                }}
              >
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns:
                      `240px repeat(${selectedProperties.length}, minmax(230px, 1fr))`,
                  }}
                >
                  <div className="border-b border-r border-slate-200 bg-slate-50 p-4 sm:p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Property details
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Compare the available information.
                    </p>
                  </div>

                  {selectedProperties.map((property) => (
                    <div
                      key={property.id}
                      className="border-b border-slate-200 p-4 sm:p-5"
                    >
                      {property.image ? (
                        <img
                          src={property.image}
                          alt={property.name}
                          className="mb-3 h-28 w-full rounded-xl object-cover"
                        />
                      ) : (
                        <div className="mb-3 flex h-28 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400">
                          No image available
                        </div>
                      )}

                      <h3 className="line-clamp-2 font-bold text-slate-900">
                        {property.name}
                      </h3>

                      <p className="mt-2 text-lg font-bold text-[#00366c]">
                        {formatPrice(
                          property.price,
                          property.currency,
                        )}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          removeProperty(property.id)
                        }
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 transition hover:text-red-700"
                      >
                        <X size={14} />
                        Remove
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          viewProperty(property.id)
                        }
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#00366c] transition hover:bg-slate-50"
                      >
                        View details
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                {(
                  [
                    {
                      title: "Price",
                      value: (p: ComparisonProperty) =>
                        formatPrice(p.price, p.currency),
                    },
                    {
                      title: "Property type",
                      value: (p: ComparisonProperty) => p.type,
                    },
                    {
                      title: "Category",
                      value: (p: ComparisonProperty) => p.category,
                    },
                    {
                      title: "Location",
                      value: (p: ComparisonProperty) => p.location,
                    },
                    {
                      title: "Bedrooms",
                      value: (p: ComparisonProperty) =>
                        formatNumber(p.beds),
                    },
                    {
                      title: "Bathrooms",
                      value: (p: ComparisonProperty) =>
                        formatNumber(p.baths),
                    },
                    {
                      title: "Parking spaces",
                      value: (p: ComparisonProperty) =>
                        formatNumber(p.parking),
                    },
                    {
                      title: "Property area",
                      value: (p: ComparisonProperty) =>
                        formatNumber(p.area, " sqm"),
                    },
                    {
                      title: "Price per sqm",
                      value: (p: ComparisonProperty) =>
                        p.pricePerSqm === null
                          ? "Not available"
                          : formatPrice(
                              p.pricePerSqm,
                              p.currency,
                            ),
                    },
                    {
                      title: "Projected yield",
                      value: (p: ComparisonProperty) =>
                        p.projectedYield === null
                          ? "Not available"
                          : `${p.projectedYield}%`,
                    },
                    {
                      title: "Average rating",
                      value: (p: ComparisonProperty) =>
                        p.rating === null
                          ? "Not available"
                          : `${p.rating.toFixed(1)} / 5`,
                    },
                    {
                      title: "Views",
                      value: (p: ComparisonProperty) =>
                        formatNumber(p.views),
                    },
                    {
                      title: "Availability",
                      value: (p: ComparisonProperty) =>
                        p.availability,
                    },
                    {
                      title: "Verified listing",
                      value: (p: ComparisonProperty) =>
                        p.verified ? "Verified" : "Not verified",
                    },
                    {
                      title: "Trust score",
                      value: (p: ComparisonProperty) =>
                        p.trustScore === null
                          ? "Not available"
                          : `${p.trustScore}/100`,
                    },
                    {
                      title: "Listed date",
                      value: (p: ComparisonProperty) =>
                        formatDate(p.createdAt),
                    },
                  ] as {
                    title: string;
                    value: (property: ComparisonProperty) => string;
                  }[]
                ).map((row) => (
                  <div
                    key={row.title}
                    className="grid"
                    style={{
                      gridTemplateColumns:
                        `240px repeat(${selectedProperties.length}, minmax(230px, 1fr))`,
                    }}
                  >
                    <div className="border-b border-r border-slate-100 bg-slate-50/70 p-4 text-sm font-semibold text-slate-600">
                      {row.title}
                    </div>

                    {selectedProperties.map((property) => (
                      <div
                        key={property.id}
                        className="break-words border-b border-slate-100 p-4 text-sm text-slate-700"
                      >
                        {row.title === "Verified listing" ? (
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              property.verified
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {property.verified ? (
                              <ShieldCheck size={15} />
                            ) : (
                              <X size={15} />
                            )}
                            {row.value(property)}
                          </span>
                        ) : row.title === "Trust score" &&
                          property.trustScore !== null ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#00366c]">
                            <CheckCircle2 size={15} />
                            {row.value(property)}
                          </span>
                        ) : (
                          row.value(property)
                        )}
                      </div>
                    ))}
                  </div>
                ))}

                <div
                  className="grid"
                  style={{
                    gridTemplateColumns:
                      `240px repeat(${selectedProperties.length}, minmax(230px, 1fr))`,
                  }}
                >
                  <div className="border-r border-slate-200 bg-slate-50 p-4 font-semibold text-slate-600">
                    Amenities
                  </div>

                  {selectedProperties.map((property) => (
                    <div
                      key={property.id}
                      className="p-4"
                    >
                      {property.amenities.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {property.amenities.map((amenity) => (
                            <span
                              key={amenity}
                              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-[#00366c]"
                            >
                              <Check size={12} />
                              {amenity}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400">
                          No amenities listed
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div
                  className="grid border-t border-slate-200"
                  style={{
                    gridTemplateColumns:
                      `240px repeat(${selectedProperties.length}, minmax(230px, 1fr))`,
                  }}
                >
                  <div className="border-r border-slate-200 bg-slate-50 p-4">
                    <p className="font-semibold text-slate-700">
                      Description
                    </p>
                  </div>

                  {selectedProperties.map((property) => (
                    <div
                      key={property.id}
                      className="p-4 text-sm leading-6 text-slate-600"
                    >
                      {property.description}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {bestProperty && (
          <section className="mb-8 rounded-[20px] border border-[#d4a017]/40 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#a87900]">
                <Heart size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#a87900]">
                  Highest available trust score
                </p>

                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {bestProperty.name}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  This property has the highest trust score
                  among the selected listings that provide one.
                  Consider price, location, verification and
                  amenities before making a final decision.
                </p>

                <p className="mt-3 font-semibold text-[#00366c]">
                  Trust score: {bestProperty.trustScore}/100
                </p>

                <button
                  type="button"
                  onClick={() =>
                    viewProperty(bestProperty.id)
                  }
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  View property
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </section>
        )}

        <footer className="flex flex-col gap-3 border-t border-slate-200 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-slate-500">
            Property information is based on the available
            listing data. Verify all details before making a
            purchase, rental or investment decision.
          </p>

          <button
            type="button"
            onClick={() =>
              setRefreshKey((value) => value + 1)
            }
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh listings
          </button>
        </footer>
      </main>
    </div>
  );
};

export default CompareProperties;
