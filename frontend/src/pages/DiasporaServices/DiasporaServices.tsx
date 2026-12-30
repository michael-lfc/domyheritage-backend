import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../../services/api";

import { diasporaProjects } from "./data/projects";
import WelcomeBanner from "./components/WelcomeBanner";
import LiveProjectCard from "./components/LiveProjectCard";
import PhotoGalleryCard from "./components/PhotoGalleryCard";
import ProgressVelocity from "./components/ProgressVelocity";
import LegalVerification from "./components/LegalVerification";
import MortgageSupport from "./components/MortgageSupport";
import MilestonesSection from "./components/MilestonesSection";

interface InvestmentOpportunities {
  id: string;
  property_id: string;
  shares_purchased?: number;
  shares?: number;
  price_per_share?: string | number;
  total_amount?: string | number;
  status?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
}

interface InvestmentOpportunitiesResponse {
  success?: boolean;
  data?: {
    data?: InvestmentOpportunities[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
  };
}

interface InvestmentOpportunitiesProperty {
  id: string;
  property_title: string;
  total_shares: number;
  price_per_share: string | number;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
}

interface InvestmentOpportunitiesPropertyResponse {
  success?: boolean;
  data?: InvestmentOpportunitiesProperty;
}

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface PropertyResponse {
  success?: boolean;
  data?: {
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
  };
}

interface PropertyDocument {
  id: string;
  user_id?: string;
  property_id: string;
  document_name: string;
  document_type: string;
  document_url: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
}

interface PropertyDocumentsResponse {
  success?: boolean;
  data?: {
    property_id?: string;
    property_title?: string;
    data?: PropertyDocument[];
    documents?: PropertyDocument[];
    items?: PropertyDocument[];
    total?: number;
  };
}

interface VerificationDocument {
  id: string;
  document_type: string;
  status: string;
  created_at?: string;
}

interface VerificationResponse {
  success?: boolean;
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  property_id?: string;
  created_at?: string;
}

interface TransactionMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface TransactionResponseData {
  data?: Transaction[];
  transactions?: Transaction[];
  items?: Transaction[];
  results?: Transaction[];
  meta?: TransactionMeta;
}

interface TransactionResponse {
  success?: boolean;
  data?: Transaction[] | TransactionResponseData;
  transactions?: Transaction[];
  items?: Transaction[];
  results?: Transaction[];
  meta?: TransactionMeta;
}

interface DiasporaPageState {
  loading: boolean;
  error: string;
}

const getFirstPropertyImage = (
  images?: PropertyImage[],
): string | undefined => {
  if (!Array.isArray(images) || images.length === 0) {
    return undefined;
  }

  const primary = images.find((image) => image?.is_primary);

  return (
    primary?.image_url ||
    primary?.url ||
    images[0]?.image_url ||
    images[0]?.url
  );
};

const formatMoney = (
  amount: string | number | undefined,
  currency = "NGN",
): string => {
  if (amount === undefined || amount === null || amount === "") {
    return `${currency} 0`;
  }

  const numericAmount = Number(amount);

  if (Number.isNaN(numericAmount)) {
    return `${currency} ${amount}`;
  }

  return `${currency} ${numericAmount.toLocaleString()}`;
};

/**
 * Normalize transaction responses from the backend.
 *
 * Supported shapes:
 *
 * 1. { data: [...] }
 * 2. { data: { data: [...] } }
 * 3. { data: { transactions: [...] } }
 * 4. { data: { items: [...] } }
 * 5. { data: { results: [...] } }
 * 6. { transactions: [...] }
 * 7. { items: [...] }
 * 8. { results: [...] }
 */
const normalizeTransactions = (
  response: TransactionResponse | null | undefined,
): Transaction[] => {
  if (!response || typeof response !== "object") {
    return [];
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (
    response.data &&
    typeof response.data === "object" &&
    !Array.isArray(response.data)
  ) {
    if (Array.isArray(response.data.data)) {
      return response.data.data;
    }

    if (Array.isArray(response.data.transactions)) {
      return response.data.transactions;
    }

    if (Array.isArray(response.data.items)) {
      return response.data.items;
    }

    if (Array.isArray(response.data.results)) {
      return response.data.results;
    }
  }

  if (Array.isArray(response.transactions)) {
    return response.transactions;
  }

  if (Array.isArray(response.items)) {
    return response.items;
  }

  if (Array.isArray(response.results)) {
    return response.results;
  }

  return [];
};

/**
 * Normalize property documents from the backend.
 */
const normalizeDocuments = (
  response: PropertyDocumentsResponse | null | undefined,
): PropertyDocument[] => {
  const payload = response?.data;

  if (!payload || typeof payload !== "object") {
    return [];
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  if (Array.isArray(payload.documents)) {
    return payload.documents;
  }

  if (Array.isArray(payload.items)) {
    return payload.items;
  }

  return [];
};

const DiasporaServices: React.FC = () => {
  const navigate = useNavigate();

  const fallbackProject = diasporaProjects[0];

  const [project, setProject] = useState(fallbackProject);

  const [investments, setInvestmentOpportunitiess] = useState<
    InvestmentOpportunities[]
  >([]);

  const [investmentSummary, setInvestmentOpportunitiesSummary] = useState({
    totalInvestmentOpportunitiess: 0,
    totalInvested: 0,
  });

  const [investmentProperty, setInvestmentOpportunitiesProperty] =
    useState<InvestmentOpportunitiesProperty | null>(null);

  const [property, setProperty] = useState<
    PropertyResponse["data"] | null
  >(null);

  const [documents, setDocuments] = useState<PropertyDocument[]>([]);

  const [verification, setVerification] =
    useState<VerificationResponse | null>(null);

  /*
   * This state is ALWAYS an array.
   *
   * This is the state that previously caused:
   *
   * TypeError: transactions.map is not a function
   */
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [pageState, setPageState] = useState<DiasporaPageState>({
    loading: true,
    error: "",
  });

  const [investing, setInvesting] = useState(false);

  /*
   * Load all diaspora-related data.
   */
  const loadDiasporaData = useCallback(async () => {
    setPageState({
      loading: true,
      error: "",
    });

    try {
      const [
        investmentResponse,
        verificationResponse,
        transactionResponse,
      ] = await Promise.all([
        api<InvestmentOpportunitiesResponse>(
          "/investment/my-investments",
        ),

        api<VerificationResponse>(
          "/verification/my-status",
        ),

        api<TransactionResponse>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),
      ]);

      /*
       * Normalize investments.
       */
      const userInvestmentOpportunitiess = Array.isArray(
        investmentResponse?.data?.data,
      )
        ? investmentResponse.data.data
        : [];

      setInvestmentOpportunitiess(userInvestmentOpportunitiess);

      /*
       * Investment summary.
       */
      setInvestmentOpportunitiesSummary({
        totalInvestmentOpportunitiess:
          investmentResponse?.data?.summary?.total_investments ??
          userInvestmentOpportunitiess.length,

        totalInvested: Number(
          investmentResponse?.data?.summary?.total_invested ?? 0,
        ),
      });

      /*
       * Verification.
       */
      setVerification(verificationResponse ?? null);

      /*
       * IMPORTANT:
       *
       * The transaction endpoint may return a paginated object
       * instead of a direct array.
       *
       * Normalize it before putting it into React state.
       */
      const normalizedTransactions =
        normalizeTransactions(transactionResponse);

      setTransactions(normalizedTransactions);

      /*
       * If the user has an investment, use its property_id
       * to retrieve the actual property, investment statistics,
       * and property documents.
       */
      const firstInvestmentOpportunities =
        userInvestmentOpportunitiess[0];

      const propertyId =
        firstInvestmentOpportunities?.property_id ||
        firstInvestmentOpportunities?.property?.id;

      if (propertyId) {
        const [
          propertyResponse,
          investmentPropertyResponse,
          documentsResponse,
        ] = await Promise.all([
          api<PropertyResponse>(
            `/properties/${propertyId}`,
          ),

          api<InvestmentOpportunitiesPropertyResponse>(
            `/investment/property/${propertyId}`,
          ),

          api<PropertyDocumentsResponse>(
            `/document-vault/property/${propertyId}`,
          ),
        ]);

        const propertyData =
          propertyResponse?.data ?? null;

        setProperty(propertyData);

        setInvestmentOpportunitiesProperty(
          investmentPropertyResponse?.data ?? null,
        );

        /*
         * Normalize documents before storing them.
         */
        setDocuments(
          normalizeDocuments(documentsResponse),
        );

        /*
         * Keep the existing LiveProjectCard contract while
         * replacing hard-coded project information with backend values.
         */
        if (propertyData) {
          const image = getFirstPropertyImage(
            propertyData.images,
          );

          setProject((currentProject) => ({
            ...currentProject,

            name:
              propertyData.property_title ||
              (
                currentProject as typeof currentProject & {
                  name?: string;
                }
              ).name,

            location:
              [propertyData.city, propertyData.state]
                .filter(Boolean)
                .join(", ") ||
              (
                currentProject as typeof currentProject & {
                  location?: string;
                }
              ).location,

            image:
              image ||
              (
                currentProject as typeof currentProject & {
                  image?: string;
                }
              ).image,
          }));
        }
      }
    } catch (error) {
      console.error(
        "Failed to load diaspora services data:",
        error,
      );

      const message =
        error instanceof Error
          ? error.message
          : "Unable to load your diaspora investment data.";

      setPageState({
        loading: false,
        error: message,
      });

      return;
    }

    setPageState({
      loading: false,
      error: "",
    });
  }, []);

  useEffect(() => {
    void loadDiasporaData();
  }, [loadDiasporaData]);

  /*
   * Project progress.
   */
  const progress = useMemo(() => {
    if (investmentProperty) {
      return Math.round(
        Number(investmentProperty.percentage_sold) || 0,
      );
    }

    return (
      (
        project as typeof project & {
          progress?: number;
        }
      ).progress ?? 0
    );
  }, [investmentProperty, project]);

  /*
   * Project phase.
   */
  const projectPhase = useMemo(() => {
    if (property?.availability_status) {
      return property.availability_status;
    }

    return (
      (
        project as typeof project & {
          phase?: string;
        }
      ).phase ?? "Active Investment"
    );
  }, [property, project]);

  /*
   * Number of project photos.
   */
  const projectPhotos = useMemo(() => {
    if (
      Array.isArray(property?.images) &&
      property.images.length > 0
    ) {
      return property.images.length;
    }

    return (
      (
        project as typeof project & {
          photos?: number;
        }
      ).photos ?? 0
    );
  }, [property, project]);

  /*
   * Starts a real investment request.
   *
   * The backend requires:
   *
   * {
   *   property_id: "uuid",
   *   shares: 5
   * }
   */
  const handleInvest = async (shares: number) => {
    /*
     * IMPORTANT:
     *
     * investmentProperty.id is the investment-property record ID.
     * The investment API requires the actual property_id.
     */
    const propertyId =
      investments[0]?.property_id ||
      investments[0]?.property?.id ||
      property?.id;

    if (!propertyId) {
      window.alert(
        "No investment property is currently available for your account.",
      );
      return;
    }

    if (!Number.isInteger(shares) || shares < 1) {
      window.alert(
        "Please enter a valid number of shares.",
      );
      return;
    }

    setInvesting(true);

    try {
      await api("/investment/invest", {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          shares,
        }),
      });

      window.alert(
        "Investment created successfully.",
      );

      await loadDiasporaData();
    } catch (error) {
      console.error(
        "Investment failed:",
        error,
      );

      window.alert(
        error instanceof Error
          ? error.message
          : "Unable to complete the investment.",
      );
    } finally {
      setInvesting(false);
    }
  };

  const handleNewInvestmentOpportunities = () => {
    if (property?.id) {
      navigate(`/properties/${property.id}`);
      return;
    }

    navigate("/investment");
  };

  const handlePhotos = () => {
    if (property?.id) {
      navigate(`/properties/${property.id}`);
      return;
    }

    window.alert(
      "No property photos are available yet.",
    );
  };

  const handleAudit = () => {
    if (documents.length > 0) {
      const verifiedCount = documents.filter(
        (document) => document.is_verified,
      ).length;

      window.alert(
        `Legal audit requested.\n\n${documents.length} document(s) found.\n${verifiedCount} document(s) verified.`,
      );

      return;
    }

    window.alert(
      "No property documents are currently available for legal audit.",
    );
  };

  const handleMortgage = () => {
    /*
     * There is no mortgage endpoint in the supplied API contract.
     * Do not invent an endpoint.
     */
    navigate("/diaspora-services-concierge");
  };

  const verifiedDocuments = useMemo(
    () =>
      documents.filter(
        (document) => document.is_verified,
      ).length,
    [documents],
  );

  const activeInvestmentOpportunitiesCount = useMemo(
    () =>
      investments.filter(
        (investment) =>
          !investment.status ||
          investment.status.toLowerCase() === "active",
      ).length,
    [investments],
  );

  return (
    <main className="min-h-screen bg-[#f7f9fc] pb-10 text-[#191c1e]">
      <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-12">
        {pageState.loading && (
          <div
            className="mb-6 rounded-xl border border-[#c2c6d2] bg-white px-5 py-4 text-sm text-[#424751]"
            role="status"
          >
            Loading your investment portfolio...
          </div>
        )}

        {pageState.error && (
          <div
            className="mb-6 rounded-xl border border-[#d7a9a9] bg-white px-5 py-4 text-sm text-[#8b1e1e]"
            role="alert"
          >
            {pageState.error}
          </div>
        )}

        <WelcomeBanner
          onNewInvestmentOpportunities={
            handleNewInvestmentOpportunities
          }
        />

        {/* Portfolio summary */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#666b75]">
              Total Investments
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {investmentSummary.totalInvestmentOpportunitiess}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#666b75]">
              Total Invested
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {formatMoney(
                investmentSummary.totalInvested,
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#666b75]">
              Active Investments
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {activeInvestmentOpportunitiesCount}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#666b75]">
              Verified Documents
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {verifiedDocuments}
            </p>
          </div>
        </section>

        {/* Investment property details */}
        {investmentProperty && (
          <section className="mb-6 rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[#795900]">
                  Investment Property
                </span>

                <h2 className="mt-1 text-2xl font-bold text-[#00366c]">
                  {investmentProperty.property_title}
                </h2>

                <p className="mt-1 text-sm text-[#666b75]">
                  {investmentProperty.total_investors} investor
                  {investmentProperty.total_investors === 1
                    ? ""
                    : "s"}{" "}
                  · {investmentProperty.total_shares} total shares
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[#f7f9fc] p-3">
                  <span className="block text-xs text-[#666b75]">
                    Share Price
                  </span>

                  <strong className="mt-1 block text-sm text-[#00366c]">
                    {formatMoney(
                      investmentProperty.price_per_share,
                    )}
                  </strong>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-3">
                  <span className="block text-xs text-[#666b75]">
                    Purchased
                  </span>

                  <strong className="mt-1 block text-sm text-[#00366c]">
                    {investmentProperty.purchased_shares}
                  </strong>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-3">
                  <span className="block text-xs text-[#666b75]">
                    Available
                  </span>

                  <strong className="mt-1 block text-sm text-[#00366c]">
                    {investmentProperty.available_shares}
                  </strong>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-3">
                  <span className="block text-xs text-[#666b75]">
                    Sold
                  </span>

                  <strong className="mt-1 block text-sm text-[#00366c]">
                    {investmentProperty.percentage_sold}%
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#e6e8eb]">
              <div
                className="h-full rounded-full bg-[#ffc641] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      0,
                      Number(
                        investmentProperty.percentage_sold,
                      ) || 0,
                    ),
                  )}%`,
                }}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={
                  investing ||
                  investmentProperty.available_shares < 1
                }
                onClick={() => handleInvest(1)}
                className="rounded-lg bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {investing
                  ? "Processing..."
                  : "Invest 1 Share"}
              </button>

              {property?.id && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/properties/${property.id}`,
                    )
                  }
                  className="rounded-lg border border-[#00366c] px-5 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#f0f5fc]"
                >
                  View Property
                </button>
              )}
            </div>
          </section>
        )}

        {/* KYC status */}
        {verification && (
          <section className="mb-6 rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[#795900]">
                  Verification Status
                </span>

                <h2 className="mt-1 text-xl font-bold text-[#00366c]">
                  KYC:{" "}
                  {verification.kyc_status
                    ? verification.kyc_status.replace(
                        /_/g,
                        " ",
                      )
                    : "Not started"}
                </h2>
              </div>

              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span
                  className={`rounded-full px-3 py-1 ${
                    verification.is_verified
                      ? "bg-[#e7f6eb] text-[#16733a]"
                      : "bg-[#fff4d6] text-[#795900]"
                  }`}
                >
                  {verification.is_verified
                    ? "KYC Verified"
                    : "KYC Pending"}
                </span>

                <span
                  className={`rounded-full px-3 py-1 ${
                    verification.bvn_verified
                      ? "bg-[#e7f6eb] text-[#16733a]"
                      : "bg-[#f1f2f4] text-[#666b75]"
                  }`}
                >
                  BVN{" "}
                  {verification.bvn_verified
                    ? "Verified"
                    : "Pending"}
                </span>

                <span
                  className={`rounded-full px-3 py-1 ${
                    verification.nin_verified
                      ? "bg-[#e7f6eb] text-[#16733a]"
                      : "bg-[#f1f2f4] text-[#666b75]"
                  }`}
                >
                  NIN{" "}
                  {verification.nin_verified
                    ? "Verified"
                    : "Pending"}
                </span>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Project Monitoring */}
          <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm transition-shadow hover:shadow-lg lg:col-span-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#d5e3ff] p-3">
                  <span className="material-symbols-outlined text-[#00366c]">
                    visibility
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl font-bold text-[#00366c]">
                    Project Monitoring
                  </h2>

                  {property && (
                    <p className="mt-1 text-sm text-[#666b75]">
                      {property.property_title}
                      {property.city
                        ? ` · ${property.city}`
                        : ""}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (property?.id) {
                    navigate(
                      `/properties/${property.id}`,
                    );
                  }
                }}
                className="hidden items-center gap-1 text-sm font-semibold text-[#795900] transition hover:opacity-70 sm:flex"
              >
                View All Sites

                <span className="material-symbols-outlined text-base">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <LiveProjectCard project={project} />

              <PhotoGalleryCard
                image={
                  getFirstPropertyImage(
                    property?.images,
                  ) ||
                  "https://lh3.googleusercontent.com/aida-public/AB6AXuAuS318v3ErIK6ZCo9hs_koZ0jj9pV35fGCn7W8k2OX_wODhYLeYDDRpEx25PFIm24Cw8gPLIsd5uMQgA5uZgk0XBosceLXpsiZ3m9-S3PX_7_IAEU2FZr-aaB04zNqz_Rk7eKeXH6B9bkjRmeGY7A1LjU7RhqwVkgQDwkzEs20CkqwGB_Xi8T8a6YDZL57SlSIEz_AgULleSsHsAoaI_MSFkRrjF5JzKG7iMCnp5UDzG20hyp9ZtXHO0t1Q-7mtkpfSaL9vsZR4oc"
                }
                count={projectPhotos}
                onClick={handlePhotos}
              />

              <ProgressVelocity
                phase={projectPhase}
                progress={progress}
              />
            </div>
          </section>

          {/* Right rail */}
          <div className="flex flex-col gap-6 lg:col-span-4">
            <LegalVerification
              onAuditRequest={handleAudit}
            />

            <MortgageSupport
              onApply={handleMortgage}
            />
          </div>

          {/* Construction updates */}
          <div className="lg:col-span-12">
            <MilestonesSection />
          </div>
        </div>

        {/* Property documents */}
        {property?.id && (
          <section className="mt-6 rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[#795900]">
                  Document Vault
                </span>

                <h2 className="mt-1 text-2xl font-bold text-[#00366c]">
                  Property Documents
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/document-vault?propertyId=${property.id}`,
                  )
                }
                className="text-sm font-semibold text-[#00366c]"
              >
                Open Vault
              </button>
            </div>

            {documents.length === 0 ? (
              <p className="rounded-xl bg-[#f7f9fc] p-4 text-sm text-[#666b75]">
                No documents are currently available
                for this property.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {documents.map((document) => (
                  <div
                    key={document.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#e0e2e7] p-4"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-[#00366c]">
                        {document.document_name}
                      </h3>

                      <p className="mt-1 text-xs text-[#666b75]">
                        {document.document_type.replace(
                          /_/g,
                          " ",
                        )}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        document.is_verified
                          ? "bg-[#e7f6eb] text-[#16733a]"
                          : "bg-[#fff4d6] text-[#795900]"
                      }`}
                    >
                      {document.is_verified
                        ? "Verified"
                        : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Recent transactions */}
        <section className="mt-6 rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#795900]">
                Transaction History
              </span>

              <h2 className="mt-1 text-2xl font-bold text-[#00366c]">
                Recent Transactions
              </h2>
            </div>

            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="text-sm font-semibold text-[#00366c]"
            >
              View All
            </button>
          </div>

          {transactions.length === 0 ? (
            <p className="rounded-xl bg-[#f7f9fc] p-4 text-sm text-[#666b75]">
              No transactions found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead>
                  <tr className="border-b border-[#e0e2e7] text-xs uppercase tracking-wide text-[#666b75]">
                    <th className="px-3 py-3">
                      Reference
                    </th>

                    <th className="px-3 py-3">
                      Type
                    </th>

                    <th className="px-3 py-3">
                      Amount
                    </th>

                    <th className="px-3 py-3">
                      Status
                    </th>

                    <th className="px-3 py-3">
                      Date
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {transactions.map((transaction) => (
                    <tr
                      key={transaction.id}
                      className="border-b border-[#f0f1f3] last:border-0"
                    >
                      <td className="px-3 py-4 text-sm font-medium text-[#00366c]">
                        {transaction.reference ||
                          transaction.id}
                      </td>

                      <td className="px-3 py-4 text-sm text-[#424751]">
                        {transaction.type
                          ? transaction.type.replace(
                              /_/g,
                              " ",
                            )
                          : "Transaction"}
                      </td>

                      <td className="px-3 py-4 text-sm font-semibold text-[#191c1e]">
                        {formatMoney(
                          transaction.amount,
                          transaction.currency ||
                            "NGN",
                        )}
                      </td>

                      <td className="px-3 py-4">
                        <span className="rounded-full bg-[#f1f2f4] px-3 py-1 text-xs font-semibold capitalize text-[#424751]">
                          {transaction.status ||
                            "unknown"}
                        </span>
                      </td>

                      <td className="px-3 py-4 text-sm text-[#666b75]">
                        {transaction.created_at
                          ? new Date(
                              transaction.created_at,
                            ).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default DiasporaServices;
