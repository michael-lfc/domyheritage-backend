import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  Filter,
  Grid2X2,
  Info,
  List,
  Loader2,
  Map,
  MapPin,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from "lucide-react";

type MarketplaceProperty = {
  id: string;
  title: string;
  location: string;
  region: string;
  assetClass: string;
  risk: string;
  price: number;
  priceLabel: string;
  yield: number;
  appreciation: number;
  image: string;
  tags: string[];
  featured?: boolean;
  currency?: string;
  bedrooms?: number;
  bathrooms?: number;
  isVerified?: boolean;
  availabilityStatus?: string;
  raw?: unknown;
};

type InvestmentDetails = {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: number | string;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
};

type UserInvestment = {
  id?: string;
  property_id?: string;
  shares?: number;
  shares_purchased?: number;
  total_amount?: number | string;
  property?: {
    id?: string;
    property_id?: string;
    property_title?: string;
  };
};

const FALLBACK_PROPERTIES: MarketplaceProperty[] = [
  {
    id: "fallback-1",
    title: "The Opus Skyline Penthouse",
    location: "Dubai Marina, UAE",
    region: "Dubai",
    assetClass: "Residential",
    risk: "Core Plus",
    price: 12500000,
    priceLabel: "$12.5M",
    yield: 6.8,
    appreciation: 22.4,
    image:
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
    tags: ["Premium Listing", "Off-Market"],
    featured: true,
  },
  {
    id: "fallback-2",
    title: "Mayfair Heritage Offices",
    location: "Mayfair, London",
    region: "London",
    assetClass: "Commercial",
    risk: "Core",
    price: 45000000,
    priceLabel: "£45M",
    yield: 4.2,
    appreciation: 15.8,
    image:
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=80",
    tags: ["Institutional", "Prime"],
  },
  {
    id: "fallback-3",
    title: "Hudson Yards Tower B",
    location: "Manhattan, New York",
    region: "New York",
    assetClass: "Mixed Use",
    risk: "Core Plus",
    price: 85200000,
    priceLabel: "$85.2M",
    yield: 5.5,
    appreciation: 18.2,
    image:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    tags: ["Institutional", "Prime"],
  },
  {
    id: "fallback-4",
    title: "Downtown Dubai Residences",
    location: "Dubai, UAE",
    region: "Dubai",
    assetClass: "Residential",
    risk: "Core Plus",
    price: 9800000,
    priceLabel: "$9.8M",
    yield: 6.1,
    appreciation: 20.3,
    image:
      "https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1200&q=80",
    tags: ["Residential", "Premium"],
  },
  {
    id: "fallback-5",
    title: "City of London Prime Offices",
    location: "London, UK",
    region: "London",
    assetClass: "Commercial",
    risk: "Core",
    price: 31500000,
    priceLabel: "£31.5M",
    yield: 4.7,
    appreciation: 12.6,
    image:
      "https://images.unsplash.com/photo-1482440308425-276ad0f28b19?auto=format&fit=crop&w=1200&q=80",
    tags: ["Prime", "Commercial"],
  },
  {
    id: "fallback-6",
    title: "Manhattan Gateway",
    location: "Midtown Manhattan, New York",
    region: "New York",
    assetClass: "Mixed Use",
    risk: "Core",
    price: 62400000,
    priceLabel: "$62.4M",
    yield: 5.1,
    appreciation: 16.9,
    image:
      "https://images.unsplash.com/photo-1522083165195-3424ed129620?auto=format&fit=crop&w=1200&q=80",
    tags: ["Mixed Use", "Institutional"],
  },
];

const getNestedData = (response: unknown): any => {
  const value = response as any;

  if (!value) return null;

  if (value?.data?.data?.data) return value.data.data.data;
  if (value?.data?.data) return value.data.data;
  if (value?.data) return value.data;

  return value;
};

const getPropertyArray = (response: unknown): any[] => {
  const value = response as any;
  const data = getNestedData(value);

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.properties)) return data.properties;
  if (Array.isArray(data?.items)) return data.items;

  return [];
};

const toNumber = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const formatMoney = (
  value: number | string | undefined,
  currency = "NGN",
): string => {
  const amount = toNumber(value);

  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US")}`;
  }

  if (currency === "GBP") {
    return `£${amount.toLocaleString("en-GB")}`;
  }

  if (currency === "AED") {
    return `AED ${amount.toLocaleString("en-US")}`;
  }

  return `₦${amount.toLocaleString("en-NG")}`;
};

const normalizeProperty = (
  property: any,
  index: number,
): MarketplaceProperty => {
  const currency = property?.currency || "NGN";
  const price = toNumber(property?.price);

  const region =
    property?.state ||
    property?.city ||
    property?.country ||
    "Global";

  const location =
    [property?.city, property?.state, property?.country]
      .filter(Boolean)
      .join(", ") || "Location unavailable";

  const assetClass =
    property?.property_type ||
    property?.propertyType ||
    property?.asset_class ||
    property?.assetClass ||
    "Real Estate";

  const title =
    property?.property_title ||
    property?.title ||
    property?.name ||
    `Investment Property ${index + 1}`;

  const image =
    property?.images?.find?.((image: any) => image?.is_primary)
      ?.image_url ||
    property?.images?.[0]?.image_url ||
    property?.image_url ||
    property?.image ||
    FALLBACK_PROPERTIES[index % FALLBACK_PROPERTIES.length]?.image ||
    "";

  return {
    id: String(property?.id ?? `property-${index}`),
    title,
    location,
    region,
    assetClass,
    risk: property?.risk || "Core Plus",
    price,
    priceLabel: formatMoney(price, currency),
    yield: toNumber(
      property?.yield ??
        property?.rental_yield ??
        property?.expected_yield ??
        property?.roi,
    ),
    appreciation: toNumber(
      property?.appreciation ??
        property?.projected_appreciation ??
        property?.capital_appreciation,
    ),
    image,
    tags: [
      property?.is_verified ? "Verified" : null,
      property?.availability_status
        ? String(property.availability_status)
        : null,
    ].filter(Boolean) as string[],
    featured: index === 0,
    currency,
    bedrooms: property?.bedrooms,
    bathrooms: property?.bathrooms,
    isVerified: Boolean(property?.is_verified),
    availabilityStatus: property?.availability_status,
    raw: property,
  };
};

export default function InstitutionMarketplace() {
  const [properties, setProperties] =
    useState<MarketplaceProperty[]>(FALLBACK_PROPERTIES);

  const [selectedAssetClass, setSelectedAssetClass] = useState("All");
  const [selectedRisk, setSelectedRisk] = useState("All");
  const [selectedRegion, setSelectedRegion] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");

  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedProperty, setSelectedProperty] =
    useState<MarketplaceProperty | null>(null);

  const [investmentDetails, setInvestmentDetails] =
    useState<InvestmentDetails | null>(null);

  const [myInvestments, setMyInvestments] =
    useState<UserInvestment[]>([]);

  const [currentUser, setCurrentUser] =
    useState<UserProfile | null>(null);

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [investmentLoading, setInvestmentLoading] = useState(false);

  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);

  const [shares, setShares] = useState("1");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchMarketplace = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", "10");
      params.set("category", "invest");
      params.set("order", "desc");
      params.set("sort", "newest");

      if (searchTerm.trim()) {
        params.set("search", searchTerm.trim());
      }

      if (selectedRegion !== "All") {
        params.set("state", selectedRegion);
      }

      if (selectedAssetClass !== "All") {
        params.set("property_type", selectedAssetClass);
      }

      const response = await api<unknown>(
        `/property/fetch-approve-property?${params.toString()}`,
      );

      const responseProperties = getPropertyArray(response);

      if (responseProperties.length > 0) {
        setProperties(
          responseProperties.map((property, index) =>
            normalizeProperty(property, index),
          ),
        );
      } else {
        setProperties([]);
      }

      const responseData = response as any;

      const root =
        responseData?.data?.data ||
        responseData?.data ||
        responseData;

      const meta =
        root?.meta ||
        root?.data?.meta ||
        responseData?.data?.data?.meta;

      if (meta) {
        setTotalPages(Math.max(1, toNumber(meta.total_pages, 1)));
      } else {
        setTotalPages(1);
      }
    } catch (err) {
      console.error("Failed to load marketplace:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load investment properties.",
      );

      setProperties(FALLBACK_PROPERTIES);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, selectedAssetClass, selectedRegion]);

  const fetchInvestorContext = useCallback(async () => {
    const [userResult, investmentsResult] = await Promise.allSettled([
      api<unknown>("/user/fetch-user"),
      api<unknown>("/investment/my-investments"),
    ]);

    if (userResult.status === "fulfilled") {
      const data = getNestedData(userResult.value);
      setCurrentUser(data || null);
    }

    if (investmentsResult.status === "fulfilled") {
      const data = getNestedData(investmentsResult.value);

      const investments = Array.isArray(data)
        ? data
        : Array.isArray(data?.investments)
          ? data.investments
          : Array.isArray(data?.data)
            ? data.data
            : [];

      setMyInvestments(investments);
    }
  }, []);

  useEffect(() => {
    void fetchMarketplace();
  }, [fetchMarketplace]);

  useEffect(() => {
    void fetchInvestorContext();
  }, [fetchInvestorContext]);

  const assetClasses = useMemo(() => {
    const values = properties
      .map((property) => property.assetClass)
      .filter(Boolean);

    return ["All", ...Array.from(new Set(values))];
  }, [properties]);

  const risks = useMemo(() => {
    const values = properties
      .map((property) => property.risk)
      .filter(Boolean);

    return ["All", ...Array.from(new Set(values))];
  }, [properties]);

  const regions = useMemo(() => {
    const values = properties
      .map((property) => property.region)
      .filter(Boolean);

    return ["All", ...Array.from(new Set(values))];
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return properties.filter((property) => {
      const matchesSearch =
        !term ||
        property.title.toLowerCase().includes(term) ||
        property.location.toLowerCase().includes(term) ||
        property.region.toLowerCase().includes(term) ||
        property.assetClass.toLowerCase().includes(term);

      const matchesAssetClass =
        selectedAssetClass === "All" ||
        property.assetClass === selectedAssetClass;

      const matchesRisk =
        selectedRisk === "All" ||
        property.risk === selectedRisk;

      const matchesRegion =
        selectedRegion === "All" ||
        property.region === selectedRegion;

      return (
        matchesSearch &&
        matchesAssetClass &&
        matchesRisk &&
        matchesRegion
      );
    });
  }, [
    properties,
    searchTerm,
    selectedAssetClass,
    selectedRisk,
    selectedRegion,
  ]);

  const investmentForSelectedProperty = useMemo(() => {
    if (!selectedProperty) return null;

    return myInvestments.find((investment) => {
      const propertyId =
        investment?.property_id ||
        investment?.property?.id ||
        investment?.property?.property_id;

      return String(propertyId) === String(selectedProperty.id);
    });
  }, [myInvestments, selectedProperty]);

  const openPropertyDetails = async (
    property: MarketplaceProperty,
  ) => {
    setSelectedProperty(property);
    setInvestmentDetails(null);
    setActionError("");
    setActionMessage("");
    setShowDetailsModal(true);
    setDetailsLoading(true);

    try {
      const response = await api<unknown>(
        `/investment/property/${encodeURIComponent(property.id)}`,
      );

      const details = getNestedData(response);
      setInvestmentDetails(details || null);
    } catch (err) {
      console.error("Failed to load investment details:", err);

      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load investment details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const openInvestmentReview = async (
    property: MarketplaceProperty,
  ) => {
    setSelectedProperty(property);
    setInvestmentDetails(null);
    setActionError("");
    setActionMessage("");
    setShares("1");
    setShowInvestmentModal(true);
    setInvestmentLoading(true);

    try {
      const response = await api<unknown>(
        `/investment/property/${encodeURIComponent(property.id)}`,
      );

      const details = getNestedData(response);
      setInvestmentDetails(details || null);
    } catch (err) {
      console.error("Failed to load investment details:", err);

      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load investment details.",
      );
    } finally {
      setInvestmentLoading(false);
    }
  };

  const handleInvestment = async () => {
    if (!selectedProperty) return;

    const requestedShares = Number(shares);

    if (!Number.isInteger(requestedShares) || requestedShares <= 0) {
      setActionError("Enter a valid number of shares.");
      return;
    }

    if (
      investmentDetails?.available_shares !== undefined &&
      requestedShares > investmentDetails.available_shares
    ) {
      setActionError(
        `Only ${investmentDetails.available_shares} shares are currently available.`,
      );
      return;
    }

    setInvestmentLoading(true);
    setActionError("");
    setActionMessage("");

    try {
      const response = await api<unknown>("/investment/invest", {
        method: "POST",
        body: JSON.stringify({
          property_id: selectedProperty.id,
          shares: requestedShares,
        }),
      });

      const data = getNestedData(response);

      setActionMessage(
        data?.message || "Investment created successfully.",
      );

      const [detailsResult, investmentsResult] =
        await Promise.allSettled([
          api<unknown>(
            `/investment/property/${encodeURIComponent(
              selectedProperty.id,
            )}`,
          ),
          api<unknown>("/investment/my-investments"),
        ]);

      if (detailsResult.status === "fulfilled") {
        setInvestmentDetails(
          getNestedData(detailsResult.value) || null,
        );
      }

      if (investmentsResult.status === "fulfilled") {
        const investmentData = getNestedData(
          investmentsResult.value,
        );

        const investments = Array.isArray(investmentData)
          ? investmentData
          : Array.isArray(investmentData?.investments)
            ? investmentData.investments
            : Array.isArray(investmentData?.data)
              ? investmentData.data
              : [];

        setMyInvestments(investments);
      }

      setShares("1");
    } catch (err) {
      console.error("Investment failed:", err);

      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to complete the investment.",
      );
    } finally {
      setInvestmentLoading(false);
    }
  };

  const openMap = (property: MarketplaceProperty) => {
    const query = encodeURIComponent(property.location);

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${query}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const clearFilters = () => {
    setSelectedAssetClass("All");
    setSelectedRisk("All");
    setSelectedRegion("All");
    setSearchTerm("");
    setPage(1);
  };

  const reportRegions = useMemo(
    () =>
      Array.from(
        new Set(
          filteredProperties
            .map((property) => property.region)
            .filter(Boolean),
        ),
      ),
    [filteredProperties],
  );

  const averageYield = useMemo(() => {
    if (!filteredProperties.length) return 0;

    return (
      filteredProperties.reduce(
        (sum, property) => sum + property.yield,
        0,
      ) / filteredProperties.length
    );
  }, [filteredProperties]);

  const averageAppreciation = useMemo(() => {
    if (!filteredProperties.length) return 0;

    return (
      filteredProperties.reduce(
        (sum, property) => sum + property.appreciation,
        0,
      ) / filteredProperties.length
    );
  }, [filteredProperties]);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#00366c]">
              <Building2 size={18} />
              Institutional Marketplace
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Global Investment Opportunities
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Discover institutional-grade real estate opportunities
              across selected global markets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:border-[#00366c]"
          >
            <BarChart3 size={17} />
            View Full Report
          </button>
        </div>

        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setPage(1);
                }}
                placeholder="Search properties, cities, regions..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((value) => !value)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c]"
            >
              <Filter size={17} />
              Filters
              {showFilters ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </button>

            <div className="flex h-12 items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex h-10 w-11 items-center justify-center rounded-lg ${
                  viewMode === "grid"
                    ? "bg-white text-[#00366c] shadow-sm"
                    : "text-slate-400"
                }`}
              >
                <Grid2X2 size={17} />
              </button>

              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex h-10 w-11 items-center justify-center rounded-lg ${
                  viewMode === "list"
                    ? "bg-white text-[#00366c] shadow-sm"
                    : "text-slate-400"
                }`}
              >
                <List size={18} />
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="mt-3 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Asset Class
                </label>

                <select
                  value={selectedAssetClass}
                  onChange={(event) => {
                    setSelectedAssetClass(event.target.value);
                    setPage(1);
                  }}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00366c]"
                >
                  {assetClasses.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Risk
                </label>

                <select
                  value={selectedRisk}
                  onChange={(event) => {
                    setSelectedRisk(event.target.value);
                    setPage(1);
                  }}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00366c]"
                >
                  {risks.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Region
                </label>

                <select
                  value={selectedRegion}
                  onChange={(event) => {
                    setSelectedRegion(event.target.value);
                    setPage(1);
                  }}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00366c]"
                >
                  {regions.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-sm font-semibold text-[#00366c] hover:underline"
                >
                  Clear all filters
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mb-6 overflow-hidden rounded-2xl bg-[#00366c] p-5 text-white shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <TrendingUp size={22} />
              </div>

              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#ffc641]">
                  Heritage AI Market Insights
                </div>

                <h2 className="text-lg font-semibold">
                  Institutional opportunity intelligence
                </h2>

                <p className="mt-1 max-w-3xl text-sm leading-6 text-white/70">
                  Current marketplace results show{" "}
                  <span className="font-semibold text-white">
                    {filteredProperties.length}
                  </span>{" "}
                  available opportunities with an average displayed
                  yield of{" "}
                  <span className="font-semibold text-[#ffc641]">
                    {averageYield.toFixed(1)}%
                  </span>
                  .
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100"
            >
              View Full Report
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-800">
                {filteredProperties.length}
              </span>{" "}
              opportunities
            </p>

            {error && (
              <p className="mt-1 text-xs text-amber-600">
                Live data could not be loaded. Showing the existing
                marketplace fallback while the connection is unavailable.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (filteredProperties.length > 0) {
                openMap(filteredProperties[0]);
              }
            }}
            disabled={!filteredProperties.length}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:border-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Map size={17} />
            Map View
            <ExternalLink size={14} />
          </button>
        </div>

        {loading && (
          <div className="mb-6 flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
            <div className="flex items-center gap-3 text-sm font-medium text-[#00366c]">
              <Loader2 size={20} className="animate-spin" />
              Loading investment opportunities...
            </div>
          </div>
        )}

        {!loading && filteredProperties.length > 0 && (
          <div
            className={
              viewMode === "grid"
                ? "grid gap-5 md:grid-cols-2 lg:grid-cols-3"
                : "space-y-4"
            }
          >
            {filteredProperties.map((property) => (
              <article
                key={property.id}
                className={`group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                  viewMode === "list"
                    ? "flex flex-col md:flex-row"
                    : property.featured
                      ? "lg:col-span-2"
                      : ""
                }`}
              >
                <div
                  className={`relative overflow-hidden ${
                    viewMode === "list"
                      ? "h-64 w-full md:h-auto md:w-72"
                      : property.featured
                        ? "h-72"
                        : "h-56"
                  }`}
                >
                  {property.image ? (
                    <img
                      src={property.image}
                      alt={property.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-100">
                      <Building2
                        className="text-slate-300"
                        size={42}
                      />
                    </div>
                  )}

                  <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
                    <div className="flex flex-wrap gap-2">
                      {property.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#00366c] shadow-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => openMap(property)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#00366c] shadow-sm transition hover:bg-white"
                      aria-label={`View ${property.title} on map`}
                    >
                      <MapPin size={17} />
                    </button>
                  </div>

                  {property.isVerified && (
                    <div className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm">
                      <ShieldCheck size={14} />
                      Verified
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#00366c]">
                        {property.assetClass}
                      </div>

                      <h3 className="text-lg font-bold leading-6 text-slate-900">
                        {property.title}
                      </h3>

                      <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                        <MapPin size={14} />
                        {property.location}
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {property.risk}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 border-y border-slate-100 py-4">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Yield
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#00366c]">
                        {property.yield
                          ? `${property.yield.toFixed(1)}%`
                          : "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Appreciation
                      </p>
                      <p className="mt-1 text-sm font-bold text-emerald-600">
                        {property.appreciation
                          ? `+${property.appreciation.toFixed(1)}%`
                          : "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Price
                      </p>
                      <p className="mt-1 truncate text-sm font-bold text-slate-900">
                        {property.priceLabel}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex gap-2 pt-5">
                    <button
                      type="button"
                      onClick={() => void openPropertyDetails(property)}
                      className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:border-[#00366c] hover:bg-slate-50"
                    >
                      View Details
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void openInvestmentReview(property)
                      }
                      className="flex-1 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                    >
                      Invest Now
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && filteredProperties.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
            <Search className="mx-auto text-slate-300" size={42} />

            <h3 className="mt-4 text-lg font-bold text-slate-900">
              No opportunities found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Try adjusting your search or filters to find available
              investment opportunities.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Clear Filters
            </button>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="mt-7 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() =>
                setPage((current) => Math.max(1, current - 1))
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft size={17} />
            </button>

            <span className="text-sm font-medium text-slate-600">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((current) =>
                  Math.min(totalPages, current + 1),
                )
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowRight size={17} />
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/5 text-[#00366c]">
              <FileCheck2 size={20} />
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Institutional verification
              </h3>

              <p className="mt-1 text-xs leading-5 text-slate-500">
                Review the verification standards applied to marketplace
                opportunities.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowVerificationModal(true)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c]"
          >
            Learn about verification
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {showDetailsModal && selectedProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#00366c]">
                  Investment Details
                </p>

                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedProperty.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              {detailsLoading ? (
                <div className="flex items-center justify-center py-12 text-sm text-[#00366c]">
                  <Loader2 size={20} className="mr-2 animate-spin" />
                  Loading investment details...
                </div>
              ) : (
                <>
                  {actionError && (
                    <div className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                      {actionError}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs text-slate-400">
                        Total Shares
                      </p>

                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {investmentDetails?.total_shares ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs text-slate-400">
                        Price Per Share
                      </p>

                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {investmentDetails?.price_per_share !== undefined
                          ? formatMoney(
                              investmentDetails.price_per_share,
                              selectedProperty.currency,
                            )
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs text-slate-400">
                        Available Shares
                      </p>

                      <p className="mt-1 text-lg font-bold text-[#00366c]">
                        {investmentDetails?.available_shares ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs text-slate-400">
                        Percentage Sold
                      </p>

                      <p className="mt-1 text-lg font-bold text-emerald-600">
                        {investmentDetails?.percentage_sold !== undefined
                          ? `${investmentDetails.percentage_sold}%`
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Users size={14} />
                        Investors
                      </div>

                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {investmentDetails?.total_investors ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs text-slate-400">
                        Your Shares
                      </p>

                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {investmentForSelectedProperty?.shares_purchased ??
                          investmentForSelectedProperty?.shares ??
                          0}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setShowDetailsModal(false)}
                      className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
                    >
                      Close
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDetailsModal(false);
                        void openInvestmentReview(selectedProperty);
                      }}
                      className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white"
                    >
                      Start Investment Review
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showInvestmentModal && selectedProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#00366c]">
                  Investment Review
                </p>

                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedProperty.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowInvestmentModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              {currentUser && (
                <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-white">
                      <Users size={17} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {currentUser.first_name || ""}{" "}
                        {currentUser.last_name || ""}
                      </p>

                      <p className="text-xs text-slate-500">
                        {currentUser.email ||
                          "Authenticated investor"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {investmentDetails && (
                <div className="mb-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-400">
                      Price / Share
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      {formatMoney(
                        investmentDetails.price_per_share,
                        selectedProperty.currency,
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-400">
                      Available
                    </p>

                    <p className="mt-1 font-bold text-[#00366c]">
                      {investmentDetails.available_shares ?? "—"}
                    </p>
                  </div>
                </div>
              )}

              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Number of shares
              </label>

              <input
                type="number"
                min="1"
                step="1"
                value={shares}
                onChange={(event) => setShares(event.target.value)}
                className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-[#00366c]"
              />

              {investmentDetails?.price_per_share !== undefined && (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#00366c]/5 px-4 py-3">
                  <span className="text-sm text-slate-600">
                    Estimated investment
                  </span>

                  <span className="font-bold text-[#00366c]">
                    {formatMoney(
                      toNumber(shares) *
                        toNumber(investmentDetails.price_per_share),
                      selectedProperty.currency,
                    )}
                  </span>
                </div>
              )}

              {investmentForSelectedProperty && (
                <div className="mt-4 flex gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                  <Info size={17} className="mt-0.5 shrink-0" />

                  <span>
                    You already have an investment position in this
                    property.
                  </span>
                </div>
              )}

              {actionError && (
                <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              {actionMessage && (
                <div className="mt-4 flex gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
                  <Check size={17} className="mt-0.5 shrink-0" />
                  <span>{actionMessage}</span>
                </div>
              )}

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvestmentModal(false)}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
                >
                  Close
                </button>

                <button
                  type="button"
                  disabled={investmentLoading}
                  onClick={() => void handleInvestment()}
                  className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {investmentLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={17} className="animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    "Confirm Investment"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#00366c]">
                  Heritage AI Market Insights
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Marketplace Report
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">
                    Opportunities
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#00366c]">
                    {filteredProperties.length}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">
                    Average Yield
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#00366c]">
                    {averageYield.toFixed(1)}%
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">
                    Avg. Appreciation
                  </p>

                  <p className="mt-1 text-2xl font-bold text-emerald-600">
                    +{averageAppreciation.toFixed(1)}%
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2">
                  <MapPin size={17} className="text-[#00366c]" />

                  <h3 className="font-semibold text-slate-900">
                    Active regions
                  </h3>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {reportRegions.length > 0 ? (
                    reportRegions.map((region) => (
                      <span
                        key={region}
                        className="rounded-full bg-[#00366c]/5 px-3 py-1.5 text-xs font-semibold text-[#00366c]"
                      >
                        {region}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">
                      No regions available.
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-[#00366c] p-5 text-white">
                <div className="flex items-center gap-2">
                  <TrendingUp size={18} />

                  <h3 className="font-semibold">
                    Market observation
                  </h3>
                </div>

                <p className="mt-3 text-sm leading-6 text-white/75">
                  The report reflects the currently loaded marketplace
                  opportunities and their displayed investment metrics.
                  Use the individual investment details to review share
                  availability and pricing before committing capital.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}

      {showVerificationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#00366c]">
                  Marketplace Standards
                </p>

                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  Learn about verification
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowVerificationModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              <div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <ShieldCheck
                  size={22}
                  className="mt-0.5 shrink-0 text-[#00366c]"
                />

                <div>
                  <h3 className="font-semibold text-slate-900">
                    Property verification
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    Verified properties are identified using the
                    verification status supplied by the marketplace
                    backend. Investment availability and fractional
                    ownership information should be reviewed through the
                    property's investment details before investing.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowVerificationModal(false)}
                className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
