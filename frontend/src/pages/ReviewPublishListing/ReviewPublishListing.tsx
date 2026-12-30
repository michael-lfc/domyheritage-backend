import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import api from "../../services/api";

import ListingPreview from "./components/ListingPreview";
import AttachedDocuments from "./components/AttachedDocuments";
import HeritageAIVerification from "./components/HeritageAIVerification";
import PublishActionCard from "./components/PublishActionCard";
import PublishSuccessModal from "./components/PublishSuccessModal";
import ReviewListingMobileNav from "./components/ReviewListingMobileNav";

interface PropertyImage {
  url?: string;
  secure_url?: string;
  [key: string]: unknown;
}

interface PropertyDetail {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string | number;
  currency: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: Array<string | PropertyImage>;
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
}

interface PropertyResponse {
  success: boolean;
  data?: PropertyDetail;
  message?: string;
}

interface PropertyDocument {
  id: string;
  user_id: string;
  property_id: string;
  document_name: string;
  document_type: string;
  document_url: string;
  qr_code?: string;
  is_verified: boolean;
  created_at: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
  };
}

interface DocumentsResponse {
  success: boolean;
  data?: {
    property_id: string;
    property_title: string;
    data: PropertyDocument[];
    total: number;
  };
  message?: string;
}

interface VerificationDocument {
  id: string;
  document_type: string;
  status: string;
  created_at: string;
}

interface VerificationResponse {
  kyc_status: string;
  is_verified: boolean;
  bvn_verified: boolean;
  nin_verified: boolean;
  documents: VerificationDocument[];
}

interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

export default function ReviewPublishListing() {
  const navigate = useNavigate();
  const location = useLocation();

  const [publishing, setPublishing] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);

  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [documents, setDocuments] = useState<PropertyDocument[]>([]);
  const [verification, setVerification] =
    useState<VerificationResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /*
   * Property ID can come from:
   *
   * /review-publish-listing?propertyId=<uuid>
   *
   * or sessionStorage when the previous property creation step
   * stored the created property.
   */
  const getPropertyId = () => {
    const params = new URLSearchParams(location.search);

    return (
      params.get("propertyId") ||
      sessionStorage.getItem("created_property_id") ||
      sessionStorage.getItem("property_id") ||
      ""
    );
  };

  useEffect(() => {
    let mounted = true;

    const loadReviewData = async () => {
      const propertyId = getPropertyId();

      if (!propertyId) {
        setLoading(false);
        setError(
          "No property ID was found. Please return to the property editor and submit the listing again.",
        );
        return;
      }

      try {
        setLoading(true);
        setError("");

        /*
         * GET /api/v1/property/:id
         */
        const propertyResponse = await api<PropertyResponse>(
          `/property/${encodeURIComponent(propertyId)}`,
        );

        if (!mounted) return;

        if (!propertyResponse?.data?.id) {
          throw new Error("Property details were not returned by the API.");
        }

        setProperty(propertyResponse.data);

        /*
         * GET /api/v1/document-vault/property/:propertyId
         *
         * A property may legitimately have zero documents, so failure
         * here should not hide the property itself.
         */
        try {
          const documentResponse = await api<DocumentsResponse>(
            `/document-vault/property/${encodeURIComponent(propertyId)}`,
          );

          if (mounted) {
            setDocuments(documentResponse.data?.data ?? []);
          }
        } catch (documentError) {
          console.warn(
            "Unable to load property documents:",
            documentError,
          );

          if (mounted) {
            setDocuments([]);
          }
        }

        /*
         * GET /api/v1/verification/my-status
         */
        try {
          const verificationResponse = await api<VerificationResponse>(
            "/verification/my-status",
          );

          if (mounted) {
            setVerification(verificationResponse);
          }
        } catch (verificationError) {
          console.warn(
            "Unable to load verification status:",
            verificationError,
          );

          if (mounted) {
            setVerification(null);
          }
        }
      } catch (err) {
        if (!mounted) return;

        const apiError = err as ApiError;

        if (apiError.status === 404) {
          setError("The property could not be found.");
        } else if (apiError.status === 401) {
          setError(
            "Your session has expired. Please log in again before reviewing this listing.",
          );
        } else {
          setError(
            apiError.message ||
              "Unable to load the property review information.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadReviewData();

    return () => {
      mounted = false;
    };
  }, [location.search]);

  /*
   * There is currently NO separate publish endpoint in the API
   * contract supplied.
   *
   * POST /api/v1/property already returns:
   *
   * "Property submitted successfully. Pending admin approval."
   *
   * Therefore this page must not pretend to publish by using a
   * setTimeout. The property has already been submitted by the
   * creation flow.
   */
  const handlePublish = () => {
    if (!property?.id) {
      setError("Unable to confirm the property submission.");
      return;
    }

    setPublishing(true);
    setError("");

    /*
     * The API has already created/submitted this property.
     * We simply show the actual submission confirmation.
     */
    window.setTimeout(() => {
      setPublishing(false);
      setSuccessOpen(true);
    }, 300);
  };

  const handleSaveDraft = () => {
    navigate("/dashboard");
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#00366c]" />
          <p className="text-sm font-medium text-slate-600">
            Loading property review...
          </p>
        </div>
      </main>
    );
  }

  if (error && !property) {
    return (
      <main className="min-h-screen bg-[#f7f9fc] px-5 py-10">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-6 flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
          >
            <ArrowLeft size={17} />
            Back to Editor
          </button>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

              <div>
                <h2 className="font-bold text-red-800">
                  Unable to load listing
                </h2>

                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-[#f7f9fc] pb-24 md:pb-16">
        <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-12 md:py-12">
          {/* Page Header */}
          <header className="mb-8 md:mb-10">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:underline"
            >
              <ArrowLeft size={17} />
              <span>Back to Editor</span>
            </button>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
              Review Listing
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 md:text-lg md:leading-7">
              Please double-check all information before your listing is
              submitted for approval. Your property details, documents, and
              verification status have been loaded from the server.
            </p>
          </header>

          {/* API error while property itself remains available */}
          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Real API property status */}
          {property && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Property status
                </p>

                <p className="mt-1 font-semibold text-[#00366c]">
                  {property.status || "pending"}
                </p>
              </div>

              <div className="flex items-center gap-2 text-sm text-slate-600">
                <CheckCircle2 className="h-5 w-5 text-green-600" />

                <span>
                  {property.availability_status || "available"}
                </span>
              </div>
            </div>
          )}

          {/* Main Content */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-6">
            {/* Listing Review */}
            <div className="space-y-6 lg:col-span-8">
              <ListingPreview />

              <AttachedDocuments />

              {/* API-loaded document summary */}
              <section className="rounded-2xl border border-[#c2c6d2] bg-white p-6">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-[#00366c]">
                      Property Documents
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Documents currently attached to this property.
                    </p>
                  </div>

                  <span className="rounded-full bg-[#d5e3ff] px-3 py-1 text-xs font-bold text-[#00366c]">
                    {documents.length}
                  </span>
                </div>

                {documents.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                    No property documents were returned by the document
                    vault.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {documents.map((document) => (
                      <div
                        key={document.id}
                        className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-semibold text-slate-800">
                            {document.document_name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {document.document_type}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              document.is_verified
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {document.is_verified
                              ? "Verified"
                              : "Pending verification"}
                          </span>

                          {document.document_url && (
                            <a
                              href={document.document_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sm font-semibold text-[#00366c] hover:underline"
                            >
                              View
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Verification + Publish */}
            <aside className="space-y-6 lg:col-span-4">
              <HeritageAIVerification />

              {/* Real KYC status */}
              <section className="rounded-2xl border border-[#c2c6d2] bg-white p-6">
                <h2 className="text-lg font-bold text-[#00366c]">
                  Verification Status
                </h2>

                {verification ? (
                  <div className="mt-4 space-y-3">
                    <StatusRow
                      label="KYC Status"
                      value={verification.kyc_status}
                    />

                    <StatusRow
                      label="BVN"
                      value={
                        verification.bvn_verified
                          ? "Verified"
                          : "Not verified"
                      }
                    />

                    <StatusRow
                      label="NIN"
                      value={
                        verification.nin_verified
                          ? "Verified"
                          : "Not verified"
                      }
                    />

                    <StatusRow
                      label="Overall verification"
                      value={
                        verification.is_verified
                          ? "Verified"
                          : "Pending"
                      }
                    />
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    Verification status could not be loaded.
                  </p>
                )}
              </section>

              <PublishActionCard
                publishing={publishing}
                onPublish={handlePublish}
                onSaveDraft={handleSaveDraft}
              />
            </aside>
          </div>
        </div>
      </main>

      {/* Page-specific mobile navigation */}
      <ReviewListingMobileNav />

      {/* Publish success modal */}
      <PublishSuccessModal
        open={successOpen}
        onClose={() => setSuccessOpen(false)}
        onDashboard={() => navigate("/dashboard")}
      />
    </>
  );
}

function StatusRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3">
      <span className="text-sm text-slate-600">{label}</span>

      <span className="text-right text-sm font-semibold capitalize text-slate-800">
        {value}
      </span>
    </div>
  );
}
