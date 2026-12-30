import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Gavel,
  HelpCircle,
  Loader2,
  LockKeyhole,
  Building2,
  Menu,
  MessageCircle,
  Shield,
  Sparkles,
  Verified,
  X,
} from "lucide-react";
import api from "../../services/api";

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
}

interface VerificationDocument {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
}

interface VerificationStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: Array<{
    id: string;
    document_type?: string;
    status?: string;
    created_at?: string;
  }>;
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
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: PropertyImage[];
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string | null;
  };
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

interface Escrow {
  id?: string;
  transaction_id?: string;
  status?: string;
  released_at?: string | null;
  created_at?: string;
  transaction?: Transaction;
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface SupportResponse {
  message?: string;
  ticket?: {
    id?: string;
    status?: string;
  };
}

interface JourneyStep {
  number: number;
  title: string;
  description: string;
  status: "completed" | "active" | "pending";
  image: string;
}

const journeySteps: JourneyStep[] = [
  {
    number: 1,
    title: "Regional Hub Discovery",
    description:
      "Discover the property and understand its location, market context and investment potential.",
    status: "completed",
    image:
      "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80",
  },
  {
    number: 2,
    title: "Property Review",
    description:
      "Review the property details, amenities, verification state and supporting information.",
    status: "active",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80",
  },
  {
    number: 3,
    title: "Legal & Compliance",
    description:
      "Complete identity verification and review the available legal and title documentation.",
    status: "pending",
    image:
      "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
  },
  {
    number: 4,
    title: "Secure Escrow",
    description:
      "Track your acquisition transaction and the secure escrow process.",
    status: "pending",
    image:
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=900&q=80",
  },
  {
    number: 5,
    title: "Registry Verification",
    description:
      "Confirm property documentation and registry-related verification before completion.",
    status: "pending",
    image:
      "https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=900&q=80",
  },
  {
    number: 6,
    title: "Asset Management",
    description:
      "Move into the ownership and ongoing asset-management stage.",
    status: "pending",
    image:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=900&q=80",
  },
];

const formatCurrency = (
  amount?: string | number,
  currency = "NGN",
) => {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} ${amount}`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericAmount);
};

const formatDate = (value?: string | null) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const normalizeEnvelope = <T,>(
  response: ApiEnvelope<T> | T,
): T => {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    response.data !== undefined
  ) {
    return response.data as T;
  }

  return response as T;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to load the verification journey.";
};

const getImageUrl = (property?: Property) => {
  const images = property?.images ?? [];

  const primary =
    images.find((image) => image.is_primary) ??
    images[0];

  return primary?.image_url || primary?.url;
};


const statusLabel = (status?: string) => {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
};

const getInitials = (user?: UserProfile) => {
  const first = user?.first_name?.[0] ?? "";
  const last = user?.last_name?.[0] ?? "";

  return `${first}${last}`.toUpperCase() || "U";
};

const StepIcon = ({
  step,
}: {
  step: JourneyStep;
}) => {
  if (step.status === "completed") {
    return <Check className="h-5 w-5" />;
  }

  if (step.number === 2) {
    return <Building2 className="h-5 w-5" />;
  }

  if (step.number === 3) {
    return <Gavel className="h-5 w-5" />;
  }

  if (step.number === 4) {
    return <Shield className="h-5 w-5" />;
  }

  if (step.number === 5) {
    return <Verified className="h-5 w-5" />;
  }

  return <Sparkles className="h-5 w-5" />;
};

interface StepCardProps {
  step: JourneyStep;
  property?: Property;
  onSubmitOffer: () => void;
  onDownloadBrochure: () => void;
  onViewHubInsights: () => void;
}

const StepCard = ({
  step,
  property,
  onSubmitOffer,
  onDownloadBrochure,
  onViewHubInsights,
}: StepCardProps) => {
  const isActive = step.status === "active";
  const isCompleted = step.status === "completed";

  return (
    <div
      className={`group overflow-hidden rounded-[24px] border bg-white shadow-sm transition-all duration-300 ${
        isActive
          ? "border-[#00366c]/30 shadow-[#00366c]/10"
          : "border-slate-200"
      }`}
    >
      <div className="grid md:grid-cols-[220px_1fr]">
        <div className="relative min-h-[190px] overflow-hidden">
          <img
            src={
              getImageUrl(property) ||
              step.image
            }
            alt={step.title}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

          <div className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#00366c] shadow-lg">
            <StepIcon step={step} />
          </div>

          <div className="absolute bottom-4 left-4 right-4">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              Step {step.number}
            </span>
            <h3 className="mt-1 text-lg font-bold text-white">
              {step.title}
            </h3>
          </div>
        </div>

        <div className="flex flex-col justify-between p-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    isCompleted
                      ? "bg-emerald-50 text-emerald-700"
                      : isActive
                        ? "bg-[#00366c]/10 text-[#00366c]"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {isCompleted
                    ? "Completed"
                    : isActive
                      ? "Current step"
                      : "Upcoming"}
                </span>
              </div>

              {property?.is_verified && step.number === 2 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <CircleCheck className="h-4 w-4" />
                  Verified
                </span>
              )}
            </div>

            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600">
              {step.description}
            </p>

            {isActive && property && (
              <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <span className="font-semibold text-slate-900">
                    {property.property_title ||
                      "Selected Property"}
                  </span>

                  {(property.city || property.state) && (
                    <span className="text-slate-500">
                      {[
                        property.city,
                        property.state,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}

                  <span className="font-semibold text-[#00366c]">
                    {formatCurrency(
                      property.price,
                      property.currency,
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {isCompleted && (
              <button
                type="button"
                onClick={onViewHubInsights}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#00366c]/30 hover:bg-slate-50"
              >
                View Hub Insights
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {isActive && (
              <>
                <button
                  type="button"
                  onClick={onSubmitOffer}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#002c59]"
                >
                  Submit Offer
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onDownloadBrochure}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  Download Brochure
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function BuyToVerifyPrototypeWalkthrough() {
  const navigate = useNavigate();

  const params = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const routePropertyId =
    params.propertyId || params.id;

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [properties, setProperties] =
    useState<Property[]>([]);

  const [property, setProperty] =
    useState<Property | null>(null);

  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  void transactions;

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [escrow, setEscrow] =
    useState<Escrow | null>(null);

  const [documents, setDocuments] =
    useState<VerificationDocument[]>([]);

  const [selectedDocument, setSelectedDocument] =
    useState<VerificationDocument | null>(null);

  const [user, setUser] =
    useState<UserProfile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [loadingProperty, setLoadingProperty] =
    useState(false);

  const [loadingDocument, setLoadingDocument] =
    useState(false);

  const [error, setError] =
    useState("");

  const [supportOpen, setSupportOpen] =
    useState(false);

  const [supportIssue, setSupportIssue] =
    useState("");

  const [supportSubmitting, setSupportSubmitting] =
    useState(false);

  const [supportMessage, setSupportMessage] =
    useState("");

  const [currentStep, setCurrentStep] =
    useState(2);

  const loadProperty = useCallback(
    async (propertyId: string) => {
      setLoadingProperty(true);

      try {
        const response =
          await api<
            ApiEnvelope<Property>
          >(`/property/${propertyId}`);

        const loadedProperty =
          normalizeEnvelope<Property>(
            response,
          );

        setProperty(loadedProperty);
      } catch (requestError) {
        console.error(
          "Failed to load property:",
          requestError,
        );
        setError(
          getErrorMessage(requestError),
        );
      } finally {
        setLoadingProperty(false);
      }
    },
    [],
  );

  const loadDocument = useCallback(
    async (documentId: string) => {
      setLoadingDocument(true);

      try {
        const response =
          await api<
            ApiEnvelope<VerificationDocument>
          >(`/document-vault/${documentId}`);

        const document =
          normalizeEnvelope<VerificationDocument>(
            response,
          );

        setSelectedDocument(document);

        if (document.document_url) {
          window.open(
            document.document_url,
            "_blank",
            "noopener,noreferrer",
          );
        }
      } catch (requestError) {
        console.error(
          "Failed to load document:",
          requestError,
        );
        setError(
          getErrorMessage(requestError),
        );
      } finally {
        setLoadingDocument(false);
      }
    },
    [],
  );

  const loadDashboardData = useCallback(
    async () => {
      setLoading(true);
      setError("");

      try {
        const [
          propertyResponse,
          verificationResponse,
          transactionResponse,
          userResponse,
        ] = await Promise.all([
          api<
            ApiEnvelope<{
              data?: Property[];
              meta?: {
                total?: number;
                page?: number;
                limit?: number;
                total_pages?: number;
              };
            }>
          >(
            "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
          ),

          api<VerificationStatus>(
            "/verification/my-status",
          ),

          api<{
            data?: Transaction[];
            meta?: {
              total?: number;
              page?: number;
              limit?: number;
              total_pages?: number;
            };
          }>(
            "/transaction/my-history?page=1&limit=10&order=desc",
          ),

          api<ApiEnvelope<UserProfile>>(
            "/user/fetch-user",
          ),
        ]);

        const propertyPayload =
          normalizeEnvelope<{
            data?: Property[];
          }>(propertyResponse);

        const propertyList =
          propertyPayload?.data ?? [];

        setProperties(propertyList);

        setVerification(
          normalizeEnvelope<VerificationStatus>(
            verificationResponse,
          ),
        );

        const transactionPayload =
          normalizeEnvelope<{
            data?: Transaction[];
          }>(transactionResponse);

        const transactionList =
          transactionPayload?.data ?? [];

        setTransactions(transactionList);

        setUser(
          normalizeEnvelope<UserProfile>(
            userResponse,
          ),
        );

        const initialPropertyId =
          routePropertyId ||
          transactionList.find(
            (transaction) =>
              transaction.property_id,
          )?.property_id ||
          propertyList[0]?.id;

        if (initialPropertyId) {
          const existingProperty =
            propertyList.find(
              (item) =>
                item.id === initialPropertyId,
            );

          if (existingProperty) {
            setProperty(existingProperty);
          }

          await loadProperty(
            initialPropertyId,
          );
        }

        const initialTransaction =
          transactionList.find(
            (transaction) =>
              transaction.property_id ===
              initialPropertyId,
          ) ||
          transactionList[0];

        if (initialTransaction) {
          try {
            const detailResponse =
              await api<Transaction>(
                `/transaction/${initialTransaction.id}`,
              );

            setSelectedTransaction(
              normalizeEnvelope<Transaction>(
                detailResponse,
              ),
            );
          } catch (requestError) {
            console.error(
              "Failed to load transaction:",
              requestError,
            );

            setSelectedTransaction(
              initialTransaction,
            );
          }
        }
      } catch (requestError) {
        console.error(
          "Failed to load verification journey:",
          requestError,
        );

        setError(
          getErrorMessage(requestError),
        );
      } finally {
        setLoading(false);
      }
    },
    [loadProperty, routePropertyId],
  );

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const propertyId =
      property?.id ||
      routePropertyId;

    if (!propertyId) {
      return;
    }

    let cancelled = false;

    const loadPropertyData = async () => {
      try {
        const response =
          await api<
            ApiEnvelope<{
              property_id: string;
              property_title?: string;
              data?: VerificationDocument[];
              total?: number;
            }>
          >(
            `/document-vault/property/${propertyId}`,
          );

        if (cancelled) {
          return;
        }

        const payload =
          normalizeEnvelope<{
            property_id: string;
            property_title?: string;
            data?: VerificationDocument[];
            total?: number;
          }>(response);

        setDocuments(payload?.data ?? []);
      } catch (requestError) {
        if (!cancelled) {
          console.error(
            "Failed to load property documents:",
            requestError,
          );
        }
      }
    };

    void loadPropertyData();

    return () => {
      cancelled = true;
    };
  }, [property?.id, routePropertyId]);

  useEffect(() => {
    const transactionId =
      selectedTransaction?.id;

    if (!transactionId) {
      setEscrow(null);
      return;
    }

    let cancelled = false;

    const loadEscrow = async () => {
      try {
        const response =
          await api<ApiEnvelope<Escrow>>(
            `/escrow/${transactionId}`,
          );

        if (cancelled) {
          return;
        }

        setEscrow(
          normalizeEnvelope<Escrow>(
            response,
          ),
        );
      } catch (requestError) {
        if (!cancelled) {
          console.error(
            "Failed to load escrow:",
            requestError,
          );
          setEscrow(null);
        }
      }
    };

    void loadEscrow();

    return () => {
      cancelled = true;
    };
  }, [selectedTransaction?.id]);

  const verificationProgress =
    useMemo(() => {
      if (!verification) {
        return 0;
      }

      let completed = 0;
      let total = 3;

      if (
        verification.bvn_verified ||
        verification.nin_verified
      ) {
        completed += 1;
      }

      if (
        verification.is_verified ||
        verification.kyc_status === "verified"
      ) {
        completed += 1;
      }

      if (
        verification.documents?.some(
          (document) =>
            document.status === "approved" ||
            document.status === "verified",
        )
      ) {
        completed += 1;
      }

      if (total === 0) {
        total = 1;
      }

      return Math.round(
        (completed / total) * 100,
      );
    }, [verification]);

  const transactionProgress =
    useMemo(() => {
      const status =
        selectedTransaction?.status;

      if (
        status === "completed"
      ) {
        return 100;
      }

      if (
        status === "in_escrow"
      ) {
        return 67;
      }

      if (
        status === "pending"
      ) {
        return 45;
      }

      if (
        status === "disputed"
      ) {
        return 55;
      }

      return 0;
    }, [selectedTransaction?.status]);

  const overallCompletion =
    useMemo(() => {
      const values = [
        verificationProgress,
        transactionProgress,
      ].filter(
        (value) => value > 0,
      );

      if (!values.length) {
        return 33;
      }

      const average =
        values.reduce(
          (sum, value) => sum + value,
          0,
        ) / values.length;

      return Math.min(
        100,
        Math.max(33, Math.round(average)),
      );
    }, [
      transactionProgress,
      verificationProgress,
    ]);

  const legalPriority =
    verification?.is_verified
      ? "Verified"
      : verification?.kyc_status ===
          "submitted"
        ? "In Review"
        : "Gold Tier";

  const transactionStatus =
    selectedTransaction?.status ||
    escrow?.transaction?.status;

  const propertyLocation = [
    property?.city,
    property?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const advisorName = user
    ? [
        user.first_name,
        user.last_name,
      ]
        .filter(Boolean)
        .join(" ")
    : "Your DomyHeritage Advisor";

  const handleSelectProperty = async (
    propertyId: string,
  ) => {
    setProperty(
      properties.find(
        (item) => item.id === propertyId,
      ) ?? null,
    );

    navigate(
      `/buy-to-verify/${propertyId}`,
    );

    await loadProperty(propertyId);
  };

  const handleViewHubInsights = () => {
    if (property?.id) {
      navigate(
        `/property/${property.id}`,
      );
      return;
    }

    navigate("/explore-properties");
  };

  const handleSubmitOffer = () => {
    if (property?.id) {
      navigate(
        `/property/${property.id}`,
      );
      return;
    }

    navigate("/explore-properties");
  };

  const handleDownloadBrochure = () => {
    if (property?.id) {
      navigate(
        `/property/${property.id}`,
      );
      return;
    }

    navigate("/explore-properties");
  };

  const handleResource = async (
    documentType: string,
  ) => {
    const matchingDocument =
      documents.find((document) =>
        `${document.document_name ?? ""} ${
          document.document_type ?? ""
        }`
          .toLowerCase()
          .includes(
            documentType.toLowerCase(),
          ),
      );

    if (matchingDocument?.id) {
      await loadDocument(
        matchingDocument.id,
      );
      return;
    }

    if (documents[0]?.id) {
      await loadDocument(
        documents[0].id,
      );
      return;
    }

    navigate("/document-vault");
  };

  const handleSupportSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!user?.email) {
      setSupportMessage(
        "Please sign in again before contacting your advisor.",
      );
      return;
    }

    if (!supportIssue.trim()) {
      setSupportMessage(
        "Please describe what you need help with.",
      );
      return;
    }

    setSupportSubmitting(true);
    setSupportMessage("");

    try {
      const response =
        await api<SupportResponse>(
          "/support/new-ticket",
          {
            method: "POST",
            body: JSON.stringify({
              email: user.email,
              issue_title:
                "Buy-to-Verify Advisor Assistance",
              issue_description:
                supportIssue.trim(),
            }),
          },
        );

      setSupportMessage(
        response?.message ||
          "Your advisor request has been submitted successfully.",
      );

      setSupportIssue("");
    } catch (requestError) {
      console.error(
        "Failed to create support ticket:",
        requestError,
      );

      setSupportMessage(
        getErrorMessage(requestError),
      );
    } finally {
      setSupportSubmitting(false);
    }
  };

  const navigationItems = [
    {
      label: "Market",
      href: "/explore-properties",
    },
    {
      label: "Portfolio",
      href: "/investment",
    },
    {
      label: "Insights",
      href: "/ai-assistant",
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
        <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link
              to="/"
              className="flex items-center gap-3"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-[#00366c]">
                LUXE ASSETS
              </span>
            </Link>
          </div>
        </header>

        <div className="flex min-h-[calc(100vh-64px)] items-center justify-center px-6">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c]/10">
              <Loader2 className="h-7 w-7 animate-spin text-[#00366c]" />
            </div>
            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Preparing your verification journey
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Loading your property, verification and acquisition status.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#00366c]">
              LUXE ASSETS
            </span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {navigationItems.map(
              (item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
                >
                  {item.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c]/10 text-sm font-bold text-[#00366c] ring-2 ring-white"
              title="Profile"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(user ?? undefined)
              )}
            </Link>

            <button
              type="button"
              onClick={() =>
                setMobileMenuOpen(
                  (current) => !current,
                )
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col">
              {navigationItems.map(
                (item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() =>
                      setMobileMenuOpen(
                        false,
                      )
                    }
                    className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {item.label}
                  </Link>
                ),
              )}

              <Link
                to="/profile"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Profile
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                    <Shield className="h-3.5 w-3.5" />
                    Verification-first acquisition
                  </span>

                  {property?.is_verified && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                      <CircleCheck className="h-3.5 w-3.5" />
                      Property verified
                    </span>
                  )}
                </div>

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  Your path to verified ownership
                </h1>

                <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
                  Follow each stage of the acquisition journey, review your verification status and keep your property transaction secure.
                </p>

                {property && (
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <span className="font-semibold text-slate-900">
                      {property.property_title ||
                        "Selected property"}
                    </span>

                    {propertyLocation && (
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Building2 className="h-4 w-4" />
                        {propertyLocation}
                      </span>
                    )}

                    <span className="font-bold text-[#00366c]">
                      {formatCurrency(
                        property.price,
                        property.currency,
                      )}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 gap-3">
                <Link
                  to="/explore-properties"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Explore Market
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    setSupportOpen(true)
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#002c59]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Contact Advisor
                </button>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
            <div className="flex items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700">
              <div>
                <p className="font-bold">
                  Some journey information could not be loaded.
                </p>
                <p className="mt-1">
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setError("")
                }
                className="rounded-lg p-1 hover:bg-red-100"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">
                  Completion
                </span>
                <CircleCheck className="h-5 w-5 text-[#00366c]" />
              </div>

              <div className="mt-3 flex items-end gap-2">
                <span className="text-3xl font-bold text-slate-950">
                  {overallCompletion}%
                </span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#00366c] transition-all"
                  style={{
                    width: `${overallCompletion}%`,
                  }}
                />
              </div>
            </div>

            <div className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">
                  Estimated Time
                </span>
                <Clock3 className="h-5 w-5 text-[#00366c]" />
              </div>

              <p className="mt-3 text-3xl font-bold text-slate-950">
                12 Days
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Estimated journey timeline
              </p>
            </div>

            <div className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">
                  Legal Priority
                </span>
                <FileCheck2 className="h-5 w-5 text-[#00366c]" />
              </div>

              <p className="mt-3 text-3xl font-bold text-slate-950">
                {legalPriority}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Based on current verification status
              </p>
            </div>

            <div className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">
                  Acquisition Status
                </span>
                <Shield className="h-5 w-5 text-[#00366c]" />
              </div>

              <p className="mt-3 text-xl font-bold text-slate-950">
                {statusLabel(
                  transactionStatus ||
                    verification?.kyc_status ||
                    "review",
                )}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Transaction and KYC state
              </p>
            </div>
          </div>
        </section>

        {properties.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                    Property selection
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-950">
                    Select an approved property
                  </h2>
                </div>

                <div className="relative">
                  <select
                    value={property?.id || ""}
                    onChange={(event) => {
                      if (
                        event.target.value
                      ) {
                        void handleSelectProperty(
                          event.target.value,
                        );
                      }
                    }}
                    className="min-w-[250px] appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-4 pr-10 text-sm font-semibold text-slate-700 outline-none focus:border-[#00366c]"
                  >
                    {properties.map(
                      (item) => (
                        <option
                          key={item.id}
                          value={item.id}
                        >
                          {item.property_title ||
                            item.id}
                        </option>
                      ),
                    )}
                  </select>

                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {loadingProperty && (
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading property details...
                </div>
              )}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#00366c]">
                Acquisition journey
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
                Buy to verify
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Every stage is designed to keep verification, documentation and transaction security visible before ownership is finalized.
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span className="font-semibold text-slate-900">
                Step {currentStep}
              </span>
              <span>
                of {journeySteps.length}
              </span>
            </div>
          </div>

          <div className="space-y-5">
            {journeySteps.map(
              (step) => (
                <div
                  key={step.number}
                  onMouseEnter={() =>
                    setCurrentStep(
                      step.number,
                    )
                  }
                >
                  <StepCard
                    step={step}
                    property={property ?? undefined}
                    onSubmitOffer={
                      handleSubmitOffer
                    }
                    onDownloadBrochure={
                      handleDownloadBrochure
                    }
                    onViewHubInsights={
                      handleViewHubInsights
                    }
                  />
                </div>
              ),
            )}
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                    <Shield className="h-5 w-5" />
                  </span>

                  <h3 className="mt-4 text-xl font-bold text-slate-950">
                    Verification-first acquisition
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Review your KYC state and the property's supporting documents before proceeding through the acquisition journey.
                  </p>
                </div>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  {verification?.is_verified
                    ? "Verified"
                    : statusLabel(
                        verification?.kyc_status ||
                          "In review",
                      )}
                </span>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    BVN
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {verification?.bvn_verified
                      ? "Verified"
                      : "Pending"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    NIN
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {verification?.nin_verified
                      ? "Verified"
                      : "Pending"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Documents
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {documents.length}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#002c59]"
                >
                  Review Profile
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  to="/document-vault"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Document Vault
                  <FileText className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                    Secure transaction
                  </p>
                  <h3 className="mt-2 text-xl font-bold text-slate-950">
                    Acquisition activity
                  </h3>
                </div>

                <LockKeyhole className="h-5 w-5 text-[#00366c]" />
              </div>

              {selectedTransaction ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-500">
                        Transaction
                      </span>
                      <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                        {statusLabel(
                          selectedTransaction.status,
                        )}
                      </span>
                    </div>

                    <p className="mt-2 break-all text-sm font-bold text-slate-900">
                      {selectedTransaction.reference ||
                        selectedTransaction.id}
                    </p>

                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {formatCurrency(
                        selectedTransaction.amount,
                        selectedTransaction.currency,
                      )}
                    </p>
                  </div>

                  {escrow && (
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-500">
                          Escrow
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {statusLabel(
                            escrow.status,
                          )}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-slate-500">
                        Created{" "}
                        {formatDate(
                          escrow.created_at,
                        )}
                      </p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Link
                      to={`/transaction/${selectedTransaction.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Transaction
                      <ExternalLink className="h-4 w-4" />
                    </Link>

                    <Link
                      to="/wallet"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#002c59]"
                    >
                      Wallet
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl bg-slate-50 p-5">
                  <p className="text-sm leading-6 text-slate-600">
                    No acquisition transaction is currently associated with this journey.
                  </p>

                  <Link
                    to="/wallet"
                    className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c]"
                  >
                    Open Wallet
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#00366c]">
                  Helpful resources
                </p>

                <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
                  Keep your verification journey informed
                </h2>
              </div>

              <Link
                to="/document-vault"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#00366c]"
              >
                View all documents
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <button
                type="button"
                onClick={() =>
                  void handleResource(
                    "whitepaper",
                  )
                }
                className="group rounded-[22px] border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-[#00366c]/30 hover:bg-white hover:shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                  <FileText className="h-5 w-5" />
                </span>

                <h3 className="mt-4 font-bold text-slate-950">
                  Verification Whitepaper
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Review available property verification documentation.
                </p>

                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c]">
                  Open resource
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleResource(
                    "security",
                  )
                }
                className="group rounded-[22px] border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-[#00366c]/30 hover:bg-white hover:shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                  <Shield className="h-5 w-5" />
                </span>

                <h3 className="mt-4 font-bold text-slate-950">
                  Smart Contract Security
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Review available security and transaction documentation.
                </p>

                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c]">
                  Open resource
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleResource(
                    "faq",
                  )
                }
                className="group rounded-[22px] border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-[#00366c]/30 hover:bg-white hover:shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                  <HelpCircle className="h-5 w-5" />
                </span>

                <h3 className="mt-4 font-bold text-slate-950">
                  Buying Process FAQ
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Find supporting information for your acquisition journey.
                </p>

                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c]">
                  Open resource
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </div>

            {documents.length > 0 && (
              <div className="mt-8 rounded-[22px] border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-950">
                      Property documents
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Documents available for the selected property.
                    </p>
                  </div>

                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {documents.length}{" "}
                    document
                    {documents.length ===
                    1
                      ? ""
                      : "s"}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-slate-100">
                  {documents.map(
                    (document) => (
                      <button
                        key={document.id}
                        type="button"
                        onClick={() =>
                          void loadDocument(
                            document.id,
                          )
                        }
                        className="flex w-full items-center justify-between gap-4 py-4 text-left hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                            <FileCheck2 className="h-5 w-5" />
                          </span>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {document.document_name ||
                                "Property document"}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {statusLabel(
                                document.document_type,
                              )}
                              {" · "}
                              {document.is_verified
                                ? "Verified"
                                : "Pending verification"}
                            </p>
                          </div>
                        </div>

                        {loadingDocument &&
                        selectedDocument?.id ===
                          document.id ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#00366c]" />
                        ) : (
                          <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </button>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="bg-[#00366c]">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div>
              <p className="text-sm font-semibold text-white/70">
                Your advisor
              </p>

              <h2 className="mt-1 text-2xl font-bold text-white">
                {advisorName}
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
                Need help with property verification, documentation or your acquisition journey? Your advisor can help you understand the next step.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setSupportOpen(true)
              }
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-100"
            >
              <MessageCircle className="h-4 w-4" />
              Contact Advisor
            </button>
          </div>
        </section>
      </main>

      {supportOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="advisor-dialog-title"
        >
          <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                  <MessageCircle className="h-5 w-5" />
                </span>

                <h2
                  id="advisor-dialog-title"
                  className="mt-4 text-2xl font-bold text-slate-950"
                >
                  Contact your advisor
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Tell us what you need help with and a support ticket will be created for your account.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSupportOpen(false);
                  setSupportMessage("");
                }}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close advisor dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={
                handleSupportSubmit
              }
              className="mt-6"
            >
              <label
                htmlFor="support-email"
                className="text-sm font-semibold text-slate-700"
              >
                Email
              </label>

              <input
                id="support-email"
                value={user?.email || ""}
                readOnly
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 outline-none"
              />

              <label
                htmlFor="support-issue"
                className="mt-5 block text-sm font-semibold text-slate-700"
              >
                How can we help?
              </label>

              <textarea
                id="support-issue"
                value={supportIssue}
                onChange={(event) =>
                  setSupportIssue(
                    event.target.value,
                  )
                }
                rows={5}
                placeholder="Describe your question or issue..."
                className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
              />

              {supportMessage && (
                <div
                  className={`mt-4 rounded-xl px-4 py-3 text-sm ${
                    supportMessage
                      .toLowerCase()
                      .includes("success")
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-50 text-slate-600"
                  }`}
                >
                  {supportMessage}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSupportOpen(false);
                    setSupportMessage("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    supportSubmitting
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#002c59] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {supportSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      Send Request
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <p>
            © {new Date().getFullYear()} Luxe Assets.
            All rights reserved.
          </p>

          <div className="flex flex-wrap gap-4">
            <Link
              to="/security"
              className="hover:text-[#00366c]"
            >
              Security
            </Link>

            <Link
              to="/document-vault"
              className="hover:text-[#00366c]"
            >
              Documents
            </Link>

            <Link
              to="/support"
              className="hover:text-[#00366c]"
            >
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
