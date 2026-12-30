import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ChangeEvent,
  FormEvent,
} from "react";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  FileCheck2,
  FileText,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import api from "../../services/api";
import VerificationHeader from "./components/VerificationHeader";
import VerificationTimeline from "./components/VerificationTimeline";
import VerificationInsight from "./components/VerificationInsight";

type Property = {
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
  images?: Array<{
    id?: string;
    url?: string;
    image_url?: string;
    secure_url?: string;
  }>;
  amenities?: Array<{
    id?: string;
    name?: string;
    title?: string;
  }>;
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
};

type VerificationDocument = {
  id: string;
  document_type?: string;
  document_url?: string;
  status?: string;
  created_at?: string;
  user_id?: string;
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
};

type PropertyVaultDocument = {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
};

type PropertyVaultResponse = {
  success?: boolean;
  data?: {
    property_id?: string;
    property_title?: string;
    data?: PropertyVaultDocument[];
    total?: number;
  };
};

type UploadResponse = {
  secure_url?: string;
  url?: string;
  data?: {
    secure_url?: string;
    url?: string;
  };
};

type VerificationDocumentResponse = {
  message?: string;
  document?: VerificationDocument;
  data?: VerificationDocument;
};

type BvnNinResponse = {
  message?: string;
  data?: {
    first_name?: string;
    last_name?: string;
    mobile?: string;
    date_of_birth?: string;
    gender?: string;
  };
};

type AiResponse = {
  success?: boolean;
  data?: {
    response?: string;
  };
  response?: string;
  message?: string;
};

type ApiError = Error & {
  status?: number;
  data?: unknown;
};

const getErrorMessage = (
  error: unknown,
  fallback: string,
) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const getUploadedUrl = (
  response: UploadResponse,
) => {
  return (
    response.secure_url ||
    response.url ||
    response.data?.secure_url ||
    response.data?.url ||
    ""
  );
};

const getAiText = (
  response: AiResponse,
) => {
  return (
    response.data?.response ||
    response.response ||
    response.message ||
    ""
  );
};

const formatPrice = (
  price?: string | number,
  currency?: string,
) => {
  if (
    price === undefined ||
    price === null ||
    price === ""
  ) {
    return "Price unavailable";
  }

  const numericPrice =
    typeof price === "number"
      ? price
      : Number(
          String(price).replace(
            /[^0-9.-]/g,
            "",
          ),
        );

  if (
    Number.isFinite(numericPrice) &&
    numericPrice > 0
  ) {
    try {
      return new Intl.NumberFormat(
        "en-NG",
        {
          style: "currency",
          currency: currency || "NGN",
          maximumFractionDigits: 0,
        },
      ).format(numericPrice);
    } catch {
      return `${currency || ""} ${numericPrice.toLocaleString()}`.trim();
    }
  }

  return `${currency || ""} ${String(price)}`.trim();
};

const getPropertyImage = (
  property?: Property | null,
) => {
  const image = property?.images?.[0];

  return (
    image?.secure_url ||
    image?.url ||
    image?.image_url ||
    ""
  );
};

const getLocation = (
  property?: Property | null,
) => {
  return [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");
};

const getVerificationDocumentState = (
  verificationStatus: VerificationStatus | null,
  vaultDocuments: PropertyVaultDocument[],
) => {
  const approved =
    Boolean(
      verificationStatus?.documents?.some(
        (document) =>
          document.status?.toLowerCase() ===
          "approved",
      ),
    ) ||
    vaultDocuments.some(
      (document) =>
        document.is_verified === true,
    );

  const pending =
    Boolean(
      verificationStatus?.documents?.some(
        (document) =>
          document.status?.toLowerCase() ===
          "pending",
      ),
    ) ||
    vaultDocuments.some(
      (document) =>
        document.is_verified === false,
    );

  if (approved) {
    return {
      state: "completed" as const,
      status: "Completed",
      description:
        "Verification documents have been verified.",
    };
  }

  if (pending) {
    return {
      state: "active" as const,
      status: "Under review",
      description:
        "Verification documents are currently being reviewed.",
    };
  }

  return {
    state: "pending" as const,
    status: "Pending",
    description:
      "Upload and submit a verification document to begin document review.",
  };
};

const getIdentityState = (
  verificationStatus: VerificationStatus | null,
) => {
  const bvnVerified =
    verificationStatus?.bvn_verified === true;

  const ninVerified =
    verificationStatus?.nin_verified === true;

  if (bvnVerified && ninVerified) {
    return {
      state: "completed" as const,
      status: "Completed",
      description:
        "Both BVN and NIN have been verified.",
    };
  }

  if (bvnVerified || ninVerified) {
    return {
      state: "active" as const,
      status: "Partially verified",
      description:
        "One identity verification check has been completed. Complete the remaining check.",
    };
  }

  return {
    state: "pending" as const,
    status: "Pending",
    description:
      "Verify your BVN and NIN to complete identity verification.",
  };
};

export default function AIVerification() {
  const navigate = useNavigate();

  const params = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const propertyId =
    params.propertyId ||
    params.id ||
    "";

  const [
    property,
    setProperty,
  ] = useState<Property | null>(null);

  const [
    verificationStatus,
    setVerificationStatus,
  ] = useState<VerificationStatus | null>(
    null,
  );

  const [
    vaultDocuments,
    setVaultDocuments,
  ] = useState<PropertyVaultDocument[]>(
    [],
  );

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    selectedFile,
    setSelectedFile,
  ] = useState<File | null>(null);

  const [
    uploading,
    setUploading,
  ] = useState(false);

  const [
    submittingDocument,
    setSubmittingDocument,
  ] = useState(false);

  const [
    uploadedUrl,
    setUploadedUrl,
  ] = useState("");

  const [
    documentType,
    setDocumentType,
  ] = useState("title_deed");

  const [
    documentMessage,
    setDocumentMessage,
  ] = useState("");

  const [
    bvnLoading,
    setBvnLoading,
  ] = useState(false);

  const [
    ninLoading,
    setNinLoading,
  ] = useState(false);

  const [
    verificationMessage,
    setVerificationMessage,
  ] = useState("");

  const [
    aiPrompt,
    setAiPrompt,
  ] = useState("");

  const [
    aiResponse,
    setAiResponse,
  ] = useState("");

  const [
    aiLoading,
    setAiLoading,
  ] = useState(false);

  const [
    aiError,
    setAiError,
  ] = useState("");

  const aiInputRef =
    useRef<HTMLInputElement | null>(
      null,
    );

  const loadPageData = useCallback(
    async (
      showRefresh = false,
    ) => {
      if (!propertyId) {
        setError(
          "No property ID was provided.",
        );
        setLoading(false);
        return;
      }

      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const [
          propertyResult,
          verificationResult,
          documentsResult,
        ] = await Promise.all([
          api<{
            success?: boolean;
            data?: Property;
          }>(
            `/property/${encodeURIComponent(
              propertyId,
            )}`,
          ),

          api<VerificationStatus>(
            "/verification/my-status",
          ),

          api<PropertyVaultResponse>(
            `/document-vault/property/${encodeURIComponent(
              propertyId,
            )}`,
          ),
        ]);

        const propertyData =
          propertyResult?.data ||
          (propertyResult as unknown as Property);

        setProperty(
          propertyData || null,
        );

        setVerificationStatus(
          verificationResult || null,
        );

        setVaultDocuments(
          documentsResult?.data?.data ||
            [],
        );
      } catch (requestError) {
        const apiError =
          requestError as ApiError;

        setError(
          getErrorMessage(
            requestError,
            "Unable to load the verification information.",
          ),
        );

        if (
          apiError.status === 404
        ) {
          setProperty(null);
          setVaultDocuments([]);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [propertyId],
  );

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file =
      event.target.files?.[0] ||
      null;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (
      file.size >
      5 * 1024 * 1024
    ) {
      setDocumentMessage(
        "File must be 5MB or smaller.",
      );
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (
      file.type &&
      !allowedTypes.includes(
        file.type,
      )
    ) {
      setDocumentMessage(
        "Please select an image or PDF file.",
      );
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    setDocumentMessage("");
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setDocumentMessage(
        "Please select a document first.",
      );
      return;
    }

    setUploading(true);
    setDocumentMessage("");

    try {
      const formData =
        new FormData();

      formData.append(
        "file",
        selectedFile,
      );

      const response =
        await api<UploadResponse>(
          "/upload",
          {
            method: "POST",
            body: formData,
          },
        );

      const url =
        getUploadedUrl(response);

      if (!url) {
        throw new Error(
          "The upload succeeded, but no document URL was returned.",
        );
      }

      setUploadedUrl(url);

      setDocumentMessage(
        "Document uploaded successfully. You can now submit it for verification.",
      );
    } catch (uploadError) {
      setDocumentMessage(
        getErrorMessage(
          uploadError,
          "Unable to upload the document.",
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitDocument = async (
    event?: FormEvent,
  ) => {
    event?.preventDefault();

    if (!uploadedUrl) {
      setDocumentMessage(
        "Upload the document before submitting it for verification.",
      );
      return;
    }

    setSubmittingDocument(true);
    setDocumentMessage("");

    try {
      const response =
        await api<VerificationDocumentResponse>(
          "/verification/document",
          {
            method: "POST",
            body: JSON.stringify({
              document_type:
                documentType,
              document_url:
                uploadedUrl,
            }),
          },
        );

      setDocumentMessage(
        response.message ||
          "Document uploaded successfully. Pending admin review.",
      );

      setSelectedFile(null);
      setUploadedUrl("");

      await loadPageData(true);
    } catch (submitError) {
      setDocumentMessage(
        getErrorMessage(
          submitError,
          "Unable to submit the verification document.",
        ),
      );
    } finally {
      setSubmittingDocument(false);
    }
  };

  const handleBvnVerification =
    async () => {
      const bvn = window.prompt(
        "Enter your 11-digit BVN:",
      );

      if (bvn === null) {
        return;
      }

      const normalizedBvn =
        bvn.replace(/\D/g, "");

      if (
        normalizedBvn.length !== 11
      ) {
        setVerificationMessage(
          "BVN must contain exactly 11 digits.",
        );
        return;
      }

      setBvnLoading(true);
      setVerificationMessage("");

      try {
        const response =
          await api<BvnNinResponse>(
            "/verification/bvn",
            {
              method: "POST",
              body: JSON.stringify({
                bvn: normalizedBvn,
              }),
            },
          );

        setVerificationMessage(
          response.message ||
            "BVN verified successfully.",
        );

        await loadPageData(true);
      } catch (verificationError) {
        setVerificationMessage(
          getErrorMessage(
            verificationError,
            "BVN verification failed.",
          ),
        );
      } finally {
        setBvnLoading(false);
      }
    };

  const handleNinVerification =
    async () => {
      const nin = window.prompt(
        "Enter your 11-digit NIN:",
      );

      if (nin === null) {
        return;
      }

      const normalizedNin =
        nin.replace(/\D/g, "");

      if (
        normalizedNin.length !== 11
      ) {
        setVerificationMessage(
          "NIN must contain exactly 11 digits.",
        );
        return;
      }

      setNinLoading(true);
      setVerificationMessage("");

      try {
        const response =
          await api<BvnNinResponse>(
            "/verification/nin",
            {
              method: "POST",
              body: JSON.stringify({
                nin: normalizedNin,
              }),
            },
          );

        setVerificationMessage(
          response.message ||
            "NIN verified successfully.",
        );

        await loadPageData(true);
      } catch (verificationError) {
        setVerificationMessage(
          getErrorMessage(
            verificationError,
            "NIN verification failed.",
          ),
        );
      } finally {
        setNinLoading(false);
      }
    };

  const handleAiSubmit = async (
    event?: FormEvent,
  ) => {
    event?.preventDefault();

    const prompt =
      aiPrompt.trim();

    if (!prompt) {
      setAiError(
        "Enter a question for the AI assistant.",
      );
      aiInputRef.current?.focus();
      return;
    }

    if (aiLoading) {
      return;
    }

    setAiLoading(true);
    setAiError("");

    try {
      const response =
        await api<AiResponse>(
          "/ai/assistant",
          {
            method: "POST",
            body: JSON.stringify({
              prompt,
            }),
          },
        );

      const answer =
        getAiText(response);

      if (!answer) {
        throw new Error(
          "The AI assistant returned an empty response.",
        );
      }

      setAiResponse(answer);
      setAiPrompt("");
    } catch (assistantError) {
      setAiError(
        getErrorMessage(
          assistantError,
          "Unable to contact the AI assistant.",
        ),
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleDocumentOpen = (
    documentId: string,
  ) => {
    navigate(
      `/document-vault/${documentId}`,
    );
  };

  const handleQrVerification = (
    qrCode: string,
  ) => {
    navigate(
      `/document-verification?qrCode=${encodeURIComponent(
        qrCode,
      )}`,
    );
  };

  const documentVerification =
    useMemo(
      () =>
        getVerificationDocumentState(
          verificationStatus,
          vaultDocuments,
        ),
      [
        verificationStatus,
        vaultDocuments,
      ],
    );

  const identityVerification =
    useMemo(
      () =>
        getIdentityState(
          verificationStatus,
        ),
      [verificationStatus],
    );

  const propertyVerification =
    useMemo(() => {
      if (property?.is_verified) {
        return {
          state:
            "completed" as const,
          status: "Verified",
          description:
            "The property is marked as verified by DomyHeritage.",
        };
      }

      if (property) {
        return {
          state:
            "completed" as const,
          status: "Retrieved",
          description:
            "Property information was successfully retrieved from DomyHeritage.",
        };
      }

      return {
        state:
          "pending" as const,
        status: "Unavailable",
        description:
          "Property information could not be retrieved.",
      };
    }, [property]);

  const timelineData = useMemo(
    () => ({
      documentState:
        documentVerification.state,
      documentStatus:
        documentVerification.status,
      documentDescription:
        documentVerification.description,

      imageState:
        identityVerification.state,
      imageStatus:
        identityVerification.status,
      imageDescription:
        identityVerification.description,

      titleState:
        propertyVerification.state,
      titleStatus:
        propertyVerification.status,
      titleDescription:
        propertyVerification.description,
    }),
    [
      documentVerification,
      identityVerification,
      propertyVerification,
    ],
  );

  const confidence = useMemo(() => {
    let score = 0;

    if (property) {
      score += 25;
    }

    if (
      verificationStatus?.bvn_verified
    ) {
      score += 25;
    }

    if (
      verificationStatus?.nin_verified
    ) {
      score += 25;
    }

    if (
      verificationStatus?.is_verified
    ) {
      score += 25;
    } else if (
      vaultDocuments.some(
        (document) =>
          document.is_verified,
      )
    ) {
      score += 25;
    }

    return score;
  }, [
    property,
    verificationStatus,
    vaultDocuments,
  ]);

  const verificationTitle =
    verificationStatus?.is_verified
      ? "Verified"
      : verificationStatus?.kyc_status ===
          "submitted" ||
        verificationStatus?.kyc_status ===
          "pending"
        ? "Verification in progress"
        : "Verification required";

  if (!propertyId) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={() =>
              navigate(-1)
            }
            className="mb-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft size={17} />
            Back
          </button>

          <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
            <XCircle
              className="mx-auto mb-3 text-red-500"
              size={42}
            />

            <h1 className="text-xl font-bold text-slate-900">
              Property ID required
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Open AI Verification from a
              specific property.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(-1)
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft size={17} />
            Back
          </button>

          <button
            type="button"
            onClick={() =>
              void loadPageData(true)
            }
            disabled={
              loading ||
              refreshing
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#00366c]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {refreshing ? (
              <Loader2
                size={17}
                className="animate-spin"
              />
            ) : (
              <ShieldCheck size={17} />
            )}
            Refresh verification
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            <XCircle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                Unable to load verification
              </p>

              <p className="mt-1">
                {error}
              </p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[500px] items-center justify-center rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="text-center">
              <Loader2
                size={40}
                className="mx-auto animate-spin text-[#00366c]"
              />

              <p className="mt-4 text-sm font-medium text-slate-600">
                Loading AI verification...
              </p>
            </div>
          </div>
        ) : (
          <>
            <VerificationHeader
              title={
                property?.property_title ||
                "Property Verification"
              }
              address={
                getLocation(
                  property,
                ) ||
                "Location unavailable"
              }
              verificationStatus={
                verificationTitle
              }
              confidence={
                confidence
              }
              isVerified={
                Boolean(
                  verificationStatus?.is_verified ||
                    property?.is_verified,
                )
              }
              bvnVerified={
                Boolean(
                  verificationStatus?.bvn_verified,
                )
              }
              ninVerified={
                Boolean(
                  verificationStatus?.nin_verified,
                )
              }
              verifyingBVN={
                bvnLoading
              }
              verifyingNIN={
                ninLoading
              }
              onVerifyBVN={
                handleBvnVerification
              }
              onVerifyNIN={
                handleNinVerification
              }
            />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <main className="space-y-6">
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="mb-2 flex items-center gap-2 text-[#00366c]">
                        <FileCheck2
                          size={20}
                        />

                        <span className="text-sm font-bold uppercase tracking-wide">
                          Property verification
                        </span>
                      </div>

                      <h1 className="text-2xl font-bold text-slate-900">
                        {property?.property_title ||
                          "Property"}
                      </h1>

                      <p className="mt-2 text-sm text-slate-500">
                        {getLocation(
                          property,
                        ) ||
                          "Location unavailable"}
                      </p>
                    </div>

                    {property?.is_verified && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2
                          size={15}
                        />
                        Verified property
                      </span>
                    )}
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Price
                      </p>

                      <p className="mt-1 text-base font-bold text-slate-900">
                        {formatPrice(
                          property?.price,
                          property?.currency,
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Bedrooms
                      </p>

                      <p className="mt-1 text-base font-bold text-slate-900">
                        {property?.bedrooms ??
                          "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Bathrooms
                      </p>

                      <p className="mt-1 text-base font-bold text-slate-900">
                        {property?.bathrooms ??
                          "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Status
                      </p>

                      <p className="mt-1 text-base font-bold capitalize text-slate-900">
                        {property?.availability_status ||
                          property?.status ||
                          "—"}
                      </p>
                    </div>
                  </div>

                  {(property?.property_description ||
                    property?.property_type ||
                    property?.property_category) && (
                    <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                      <div className="flex flex-wrap gap-2">
                        {property?.property_type && (
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                            {property.property_type.replace(
                              /_/g,
                              " ",
                            )}
                          </span>
                        )}

                        {property?.property_category && (
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                            {property.property_category.replace(
                              /_/g,
                              " ",
                            )}
                          </span>
                        )}
                      </div>

                      {property?.property_description && (
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          {
                            property.property_description
                          }
                        </p>
                      )}
                    </div>
                  )}
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-2xl bg-[#00366c]/10 p-2.5 text-[#00366c]">
                      <UserCheck
                        size={21}
                      />
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Identity verification
                      </h2>

                      <p className="text-sm text-slate-500">
                        Verify your BVN and NIN.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={
                        handleBvnVerification
                      }
                      disabled={
                        bvnLoading ||
                        Boolean(
                          verificationStatus?.bvn_verified,
                        )
                      }
                      className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 text-left transition hover:border-[#00366c]/30 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          BVN
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {verificationStatus?.bvn_verified
                            ? "Verified"
                            : "Not verified"}
                        </p>
                      </div>

                      {bvnLoading ? (
                        <Loader2
                          size={20}
                          className="animate-spin text-[#00366c]"
                        />
                      ) : verificationStatus?.bvn_verified ? (
                        <CheckCircle2
                          size={22}
                          className="text-emerald-600"
                        />
                      ) : (
                        <ShieldCheck
                          size={22}
                          className="text-[#00366c]"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={
                        handleNinVerification
                      }
                      disabled={
                        ninLoading ||
                        Boolean(
                          verificationStatus?.nin_verified,
                        )
                      }
                      className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 text-left transition hover:border-[#00366c]/30 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          NIN
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {verificationStatus?.nin_verified
                            ? "Verified"
                            : "Not verified"}
                        </p>
                      </div>

                      {ninLoading ? (
                        <Loader2
                          size={20}
                          className="animate-spin text-[#00366c]"
                        />
                      ) : verificationStatus?.nin_verified ? (
                        <CheckCircle2
                          size={22}
                          className="text-emerald-600"
                        />
                      ) : (
                        <ShieldCheck
                          size={22}
                          className="text-[#00366c]"
                        />
                      )}
                    </button>
                  </div>

                  {verificationMessage && (
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                      {verificationMessage}
                    </div>
                  )}
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-2xl bg-amber-50 p-2.5 text-amber-700">
                      <Upload
                        size={21}
                      />
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Submit verification document
                      </h2>

                      <p className="text-sm text-slate-500">
                        Upload an image or PDF up to 5MB.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={
                      handleSubmitDocument
                    }
                    className="space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="document-type"
                        className="mb-2 block text-sm font-semibold text-slate-700"
                      >
                        Document type
                      </label>

                      <select
                        id="document-type"
                        value={
                          documentType
                        }
                        onChange={(
                          event,
                        ) =>
                          setDocumentType(
                            event.target
                              .value,
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                      >
                        <option value="title_deed">
                          Title deed
                        </option>

                        <option value="deed_of_assignment">
                          Deed of assignment
                        </option>

                        <option value="survey_plan">
                          Survey plan
                        </option>

                        <option value="certificate_of_occupancy">
                          Certificate of occupancy
                        </option>

                        <option value="governors_consent">
                          Governor's consent
                        </option>

                        <option value="other">
                          Other
                        </option>
                      </select>
                    </div>

                    <div className="rounded-2xl border-2 border-dashed border-slate-200 p-5">
                      <input
                        id="verification-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={
                          handleFileChange
                        }
                        className="sr-only"
                      />

                      <label
                        htmlFor="verification-file"
                        className="flex cursor-pointer flex-col items-center justify-center text-center"
                      >
                        <div className="rounded-2xl bg-slate-100 p-3 text-slate-600">
                          <FileText
                            size={25}
                          />
                        </div>

                        <p className="mt-3 text-sm font-bold text-slate-800">
                          {selectedFile
                            ? selectedFile.name
                            : "Choose a verification document"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          PDF, JPG, PNG or WEBP ·
                          maximum 5MB
                        </p>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={
                          handleUpload
                        }
                        disabled={
                          uploading ||
                          !selectedFile
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {uploading ? (
                          <Loader2
                            size={17}
                            className="animate-spin"
                          />
                        ) : (
                          <Upload
                            size={17}
                          />
                        )}

                        Upload document
                      </button>

                      <button
                        type="submit"
                        disabled={
                          submittingDocument ||
                          !uploadedUrl
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c]/5 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submittingDocument ? (
                          <Loader2
                            size={17}
                            className="animate-spin"
                          />
                        ) : (
                          <FileCheck2
                            size={17}
                          />
                        )}

                        Submit for verification
                      </button>
                    </div>

                    {uploadedUrl && (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                        Document uploaded and
                        ready for verification
                        submission.
                      </div>
                    )}

                    {documentMessage && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                        {documentMessage}
                      </div>
                    )}
                  </form>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-2xl bg-violet-50 p-2.5 text-violet-700">
                      <Bot
                        size={21}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">
                          DomyHeritage AI
                        </h2>

                        <Sparkles
                          size={16}
                          className="text-amber-500"
                        />
                      </div>

                      <p className="text-sm text-slate-500">
                        Ask questions about DomyHeritage
                        properties and verification.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={
                      handleAiSubmit
                    }
                    className="space-y-4"
                  >
                    <div className="relative">
                      <MessageCircle
                        size={18}
                        className="absolute left-4 top-4 text-slate-400"
                      />

                      <input
                        ref={aiInputRef}
                        value={aiPrompt}
                        onChange={(
                          event,
                        ) =>
                          setAiPrompt(
                            event.target
                              .value,
                          )
                        }
                        disabled={
                          aiLoading
                        }
                        placeholder="Ask about available properties, prices, locations..."
                        className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:bg-slate-50"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={
                        aiLoading ||
                        !aiPrompt.trim()
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {aiLoading ? (
                        <Loader2
                          size={17}
                          className="animate-spin"
                        />
                      ) : (
                        <Send
                          size={17}
                        />
                      )}

                      Ask DomyHeritage AI
                    </button>
                  </form>

                  {aiError && (
                    <div className="mt-4 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                      {aiError}
                    </div>
                  )}

                  {aiResponse && (
                    <div className="mt-5 rounded-2xl border border-[#00366c]/10 bg-[#00366c]/5 p-4">
                      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                        <Bot
                          size={17}
                        />
                        AI response
                      </div>

                      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {aiResponse}
                      </p>
                    </div>
                  )}

                  <p className="mt-4 text-xs leading-5 text-slate-500">
                    Property-listing questions are
                    grounded by the DomyHeritage backend
                    using approved database listings before
                    Gemini generates the response.
                  </p>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-2xl bg-emerald-50 p-2.5 text-emerald-700">
                        <FileText
                          size={21}
                        />
                      </div>

                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          Property documents
                        </h2>

                        <p className="text-sm text-slate-500">
                          Documents stored for this property.
                        </p>
                      </div>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                      {
                        vaultDocuments.length
                      }
                    </span>
                  </div>

                  {vaultDocuments.length ===
                  0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                      <FileText
                        size={30}
                        className="mx-auto text-slate-300"
                      />

                      <p className="mt-3 text-sm font-semibold text-slate-600">
                        No property documents
                        available.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {vaultDocuments.map(
                        (document) => (
                          <div
                            key={
                              document.id
                            }
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900">
                                {document.document_name ||
                                  document.document_type ||
                                  "Property document"}
                              </p>

                              <p className="mt-1 text-xs capitalize text-slate-500">
                                {(
                                  document.document_type ||
                                  "document"
                                ).replace(
                                  /_/g,
                                  " ",
                                )}
                              </p>

                              <div className="mt-2 flex flex-wrap gap-2">
                                {document.is_verified ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2
                                      size={12}
                                    />
                                    Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleDocumentOpen(
                                    document.id,
                                  )
                                }
                                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                              >
                                View
                              </button>

                              {document.qr_code && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQrVerification(
                                      document.qr_code!,
                                    )
                                  }
                                  className="rounded-xl bg-[#00366c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0b4d91]"
                                >
                                  Verify QR
                                </button>
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </section>
              </main>

              <aside className="space-y-6">
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <VerificationTimeline
                    {...timelineData}
                  />
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <VerificationInsight
                    uploading={
                      uploading
                    }
                    submittingDocument={
                      submittingDocument
                    }
                    uploadUrl={
                      uploadedUrl
                    }
                    documents={
                      vaultDocuments
                    }
                    onUpload={
                      handleFileChange
                    }
                    onSubmitDocument={() =>
                      void handleSubmitDocument()
                    }
                    onOpenDocument={
                      handleDocumentOpen
                    }
                    onVerifyDocument={
                      handleQrVerification
                    }
                  />
                </section>

                {property && (
                  <Link
                    to={`/property/${property.id}`}
                    className="block rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#00366c]/20 hover:shadow-md"
                  >
                    <div className="flex gap-4">
                      {getPropertyImage(
                        property,
                      ) ? (
                        <img
                          src={getPropertyImage(
                            property,
                          )}
                          alt={
                            property.property_title ||
                            "Property"
                          }
                          className="h-20 w-20 rounded-2xl object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                          <FileText
                            size={25}
                          />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#00366c]">
                          View property
                        </p>

                        <h3 className="mt-1 line-clamp-2 text-sm font-bold text-slate-900">
                          {property.property_title ||
                            "Property details"}
                        </h3>

                        <p className="mt-2 text-xs font-semibold text-slate-500">
                          {formatPrice(
                            property.price,
                            property.currency,
                          )}
                        </p>
                      </div>
                    </div>
                  </Link>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
