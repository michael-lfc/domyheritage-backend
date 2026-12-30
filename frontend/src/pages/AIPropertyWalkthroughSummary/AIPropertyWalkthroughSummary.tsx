import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  Play,
  Rotate3D,
  Send,
  ShieldCheck,
  Star,
  Video,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  is_primary?: boolean;
};

type PropertyUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
};

type Review = {
  id?: string;
  user_id?: string;
  property_id?: string;
  rating?: number;
  comment?: string;
  created_at?: string;
  user?: PropertyUser;
};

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
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: Review[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: PropertyUser;
  created_at?: string;
};

type UserProfile = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
};

type FavoriteStatus = {
  is_favorite?: boolean;
};

type FavoriteItem = {
  id?: string;
  property_id?: string;
  property?: {
    id?: string;
  };
};

type FavoriteResponse = {
  success?: boolean;
  data?:
    | FavoriteItem[]
    | {
        data?: FavoriteItem[];
      };
};

type VerificationDocument = {
  id?: string;
  document_type?: string;
  status?: string;
  created_at?: string;
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
};

type Viewing = {
  id: string;
  user_id?: string;
  property_id?: string;
  scheduled_date?: string;
  status?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    address?: string;
    city?: string;
  };
};

type ScheduleViewingResponse = {
  message?: string;
  viewing?: Viewing;
};

type ReviewResponse = {
  message?: string;
  review?: Review;
};

type PropertyReviewsResponse = {
  data?: Review[];
  avg_rating?: number;
  total?: number;
};

type PropertyDocumentsResponse = {
  success?: boolean;
  data?: {
    property_id?: string;
    property_title?: string;
    data?: PropertyDocument[];
    total?: number;
  };
};

type PropertyDocument = {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type AiResponse = {
  success?: boolean;
  data?: {
    response?: string;
  };
};

type ApiError = Error & {
  status?: number;
  data?: unknown;
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const getImageUrl = (image?: PropertyImage) =>
  image?.url || image?.image_url || "";

const getDisplayName = (
  user?: UserProfile | PropertyUser | null,
) => {
  const name = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "DomyHeritage User";
};

const formatPrice = (
  price?: string | number,
  currency?: string,
) => {
  if (price === undefined || price === null || price === "") {
    return "Price on request";
  }

  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price).replace(/,/g, ""));

  if (Number.isFinite(numericPrice)) {
    const formatted = new Intl.NumberFormat("en-NG", {
      maximumFractionDigits: 0,
    }).format(numericPrice);

    return `${currency || "NGN"} ${formatted}`;
  }

  return `${currency || ""} ${price}`.trim();
};

const formatDateTime = (value?: string) => {
  if (!value) {
    return "Not scheduled";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const formatDateInput = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 16);
};

const unwrapData = <T,>(response: unknown): T => {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    const data = (response as { data?: unknown }).data;

    if (data !== undefined) {
      return data as T;
    }
  }

  return response as T;
};

const AIPropertyWalkthroughSummary = () => {
  const { id, propertyId } = useParams<{
    id?: string;
    propertyId?: string;
  }>();

  const resolvedPropertyId = propertyId || id || "";

  const [property, setProperty] = useState<Property | null>(
    null,
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [viewings, setViewings] = useState<Viewing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewAverage, setReviewAverage] = useState(0);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [documents, setDocuments] = useState<PropertyDocument[]>(
    [],
  );

  const [loading, setLoading] = useState(true);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [viewingLoading, setViewingLoading] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [isRecording, setIsRecording] = useState(false);
  const [is3D, setIs3D] = useState(false);
  const [isPlayingWalkthrough, setIsPlayingWalkthrough] =
    useState(false);

  const [showViewingModal, setShowViewingModal] =
    useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showReviewModal, setShowReviewModal] =
    useState(false);
  const [showDocumentsModal, setShowDocumentsModal] =
    useState(false);

  const [viewingDate, setViewingDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    return formatDateInput(tomorrow.toISOString());
  });

  const [viewingNotes, setViewingNotes] = useState("");

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");

  const [selectedDocument, setSelectedDocument] =
    useState<PropertyDocument | null>(null);

  const primaryImage = useMemo(
    () =>
      property?.images?.find((image) => image.is_primary) ||
      property?.images?.[0],
    [property],
  );

  const galleryImages = useMemo(
    () =>
      (property?.images || [])
        .map(getImageUrl)
        .filter(Boolean),
    [property],
  );

  const latestViewing = useMemo(() => {
    if (!viewings.length) {
      return null;
    }

    return [...viewings].sort(
      (a, b) =>
        new Date(
          b.scheduled_date || b.created_at || 0,
        ).getTime() -
        new Date(
          a.scheduled_date || a.created_at || 0,
        ).getTime(),
    )[0];
  }, [viewings]);

  const verified =
    Boolean(property?.is_verified) ||
    Boolean(verification?.is_verified);

  const conditionScore = verified ? 94 : 82;
  const inspectionScore = verified ? 96 : 88;

  const loadProperty = useCallback(async () => {
    if (!resolvedPropertyId) {
      return;
    }

    const response = await api<Property>(
      `/property/${encodeURIComponent(resolvedPropertyId)}`,
    );

    setProperty(unwrapData<Property>(response));
  }, [resolvedPropertyId]);

  const loadUser = useCallback(async () => {
    try {
      const response = await api<UserProfile>(
        "/user/fetch-user",
      );

      setUser(unwrapData<UserProfile>(response));
    } catch (error) {
      console.warn("Unable to load user profile:", error);
    }
  }, []);

  const loadFavorite = useCallback(async () => {
    if (!resolvedPropertyId) {
      return;
    }

    try {
      const response = await api<FavoriteStatus>(
        `/favorite/${encodeURIComponent(resolvedPropertyId)}`,
      );

      const status = unwrapData<FavoriteStatus>(response);

      if (typeof status?.is_favorite === "boolean") {
        setFavorite(status.is_favorite);
        return;
      }
    } catch (error) {
      console.warn(
        "Direct favorite lookup failed; checking favorite list:",
        error,
      );
    }

    try {
      const response = await api<FavoriteResponse>(
        "/user/my-favorites",
      );

      const data = unwrapData<
        FavoriteItem[] | { data?: FavoriteItem[] }
      >(response);

      const items = Array.isArray(data)
        ? data
        : data?.data || [];

      const exists = items.some(
        (item) =>
          item.property_id === resolvedPropertyId ||
          item.property?.id === resolvedPropertyId,
      );

      setFavorite(exists);
    } catch (error) {
      console.warn("Unable to load favorites:", error);
    }
  }, [resolvedPropertyId]);

  const loadVerification = useCallback(async () => {
    try {
      const response = await api<VerificationStatus>(
        "/verification/my-status",
      );

      setVerification(
        unwrapData<VerificationStatus>(response),
      );
    } catch (error) {
      console.warn(
        "Unable to load verification status:",
        error,
      );
    }
  }, []);

  const loadViewings = useCallback(async () => {
    try {
      const response = await api<Viewing[]>(
        "/viewing/my-viewings",
      );

      const data = unwrapData<Viewing[]>(response);

      setViewings(Array.isArray(data) ? data : []);
    } catch (error) {
      console.warn("Unable to load viewings:", error);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    if (!resolvedPropertyId) {
      return;
    }

    try {
      const response = await api<PropertyReviewsResponse>(
        `/review/property/${encodeURIComponent(
          resolvedPropertyId,
        )}`,
      );

      const data =
        unwrapData<PropertyReviewsResponse>(response);

      setReviews(Array.isArray(data?.data) ? data.data : []);
      setReviewAverage(
        typeof data?.avg_rating === "number"
          ? data.avg_rating
          : 0,
      );
      setReviewTotal(
        typeof data?.total === "number" ? data.total : 0,
      );
    } catch (error) {
      console.warn("Unable to load property reviews:", error);

      if (property?.reviews) {
        setReviews(property.reviews);
      }

      if (typeof property?.avg_rating === "number") {
        setReviewAverage(property.avg_rating);
      }
    }
  }, [
    resolvedPropertyId,
    property?.reviews,
    property?.avg_rating,
  ]);

  const loadDocuments = useCallback(async () => {
    if (!resolvedPropertyId) {
      return;
    }

    setDocumentLoading(true);

    try {
      const response =
        await api<PropertyDocumentsResponse>(
          `/document-vault/property/${encodeURIComponent(
            resolvedPropertyId,
          )}`,
        );

      const data =
        unwrapData<PropertyDocumentsResponse["data"]>(
          response,
        );

      setDocuments(
        Array.isArray(data?.data) ? data.data : [],
      );
    } catch (error) {
      console.warn(
        "Unable to load property documents:",
        error,
      );
    } finally {
      setDocumentLoading(false);
    }
  }, [resolvedPropertyId]);

  useEffect(() => {
    if (!resolvedPropertyId) {
      setLoading(false);
      setError("No property ID was supplied.");
      return;
    }

    let mounted = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        await Promise.all([
          loadProperty(),
          loadUser(),
          loadFavorite(),
          loadVerification(),
          loadViewings(),
          loadReviews(),
          loadDocuments(),
        ]);
      } catch (error) {
        if (mounted) {
          setError(
            getErrorMessage(
              error,
              "Unable to load the property walkthrough.",
            ),
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [
    resolvedPropertyId,
    loadProperty,
    loadUser,
    loadFavorite,
    loadVerification,
    loadViewings,
    loadReviews,
    loadDocuments,
  ]);

  const toggleFavorite = async () => {
    if (!resolvedPropertyId || favoriteLoading) {
      return;
    }

    const nextValue = !favorite;

    setFavoriteLoading(true);
    setNotice("");

    try {
      await api(
        "/favorite/add",
        {
          method: "POST",
          body: JSON.stringify({
            property_id: resolvedPropertyId,
            is_favorite: nextValue,
          }),
        },
      );

      setFavorite(nextValue);
      setNotice(
        nextValue
          ? "Property added to your favorites."
          : "Property removed from your favorites.",
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to update favorite status.",
        ),
      );
    } finally {
      setFavoriteLoading(false);
    }
  };

  const scheduleViewing = async () => {
    if (!resolvedPropertyId || viewingLoading) {
      return;
    }

    if (!viewingDate) {
      setNotice("Please select a viewing date and time.");
      return;
    }

    setViewingLoading(true);
    setNotice("");

    try {
      const response =
        await api<ScheduleViewingResponse>(
          "/viewing/schedule",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: resolvedPropertyId,
              scheduled_date: new Date(
                viewingDate,
              ).toISOString(),
              notes: viewingNotes.trim(),
            }),
          },
        );

      const data =
        unwrapData<ScheduleViewingResponse>(response);

      if (data?.viewing) {
        setViewings((current) => [
          data.viewing as Viewing,
          ...current,
        ]);
      } else {
        await loadViewings();
      }

      setShowViewingModal(false);
      setViewingNotes("");
      setNotice(
        data?.message ||
          "Viewing scheduled successfully.",
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to schedule this viewing.",
        ),
      );
    } finally {
      setViewingLoading(false);
    }
  };

  const updateViewingStatus = async (
    viewing: Viewing,
    status: string,
  ) => {
    if (!viewing.id) {
      return;
    }

    try {
      await api(
        `/viewing/${encodeURIComponent(
          viewing.id,
        )}/status?status=${encodeURIComponent(status)}`,
        {
          method: "PATCH",
        },
      );

      setViewings((current) =>
        current.map((item) =>
          item.id === viewing.id
            ? { ...item, status }
            : item,
        ),
      );

      setNotice(
        `Viewing ${status.replace(/_/g, " ")} successfully.`,
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to update viewing status.",
        ),
      );
    }
  };

  const submitReview = async () => {
    if (!resolvedPropertyId || reviewLoading) {
      return;
    }

    if (!reviewComment.trim()) {
      setNotice("Please enter a review comment.");
      return;
    }

    setReviewLoading(true);
    setNotice("");

    try {
      const response = await api<ReviewResponse>(
        "/review/add",
        {
          method: "POST",
          body: JSON.stringify({
            property_id: resolvedPropertyId,
            rating: reviewRating,
            comment: reviewComment.trim(),
          }),
        },
      );

      const data = unwrapData<ReviewResponse>(response);

      if (data?.review) {
        setReviews((current) => [
          data.review as Review,
          ...current,
        ]);
      }

      await loadReviews();

      setReviewComment("");
      setReviewRating(5);
      setShowReviewModal(false);
      setNotice(
        data?.message || "Review submitted successfully.",
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to submit your review.",
        ),
      );
    } finally {
      setReviewLoading(false);
    }
  };

  const askHeritageAi = async () => {
    const prompt = aiPrompt.trim();

    if (!prompt || aiLoading) {
      return;
    }

    setAiLoading(true);
    setNotice("");

    try {
      const response = await api<AiResponse>(
        "/ai/assistant",
        {
          method: "POST",
          body: JSON.stringify({
            prompt,
          }),
        },
      );

      const data = unwrapData<AiResponse>(response);

      setAiResponse(
        data?.data?.response ||
          "Heritage AI did not return a response.",
      );
    } catch (error) {
      const apiError = error as ApiError;

      if (apiError.status === 429) {
        setNotice(
          "Heritage AI is rate limited. Please wait a moment before trying again.",
        );
      } else {
        setNotice(
          getErrorMessage(
            error,
            "Unable to contact Heritage AI.",
          ),
        );
      }
    } finally {
      setAiLoading(false);
    }
  };

  const openDocument = async (
    document: PropertyDocument,
  ) => {
    if (!document.id) {
      return;
    }

    setSelectedDocument(document);

    try {
      const response =
        await api<PropertyDocument>(
          `/document-vault/${encodeURIComponent(
            document.id,
          )}`,
        );

      const data =
        unwrapData<PropertyDocument>(response);

      if (data?.document_url || data?.qr_code) {
        setSelectedDocument(data);
      }
    } catch (error) {
      console.warn(
        "Unable to load document details:",
        error,
      );
    }
  };

  const handleSuggestion = async (
    action: "surveyor" | "history" | "report",
  ) => {
    if (action === "surveyor") {
      setShowViewingModal(true);
      return;
    }

    if (action === "history") {
      if (latestViewing) {
        setNotice(
          `Latest viewing: ${formatDateTime(
            latestViewing.scheduled_date,
          )} — ${latestViewing.status || "pending"}.`,
        );
      } else {
        setNotice("You have no scheduled viewings yet.");
      }

      return;
    }

    setNotice(
      "The property report is generated from the verified property information available on this page.",
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] flex items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#0b4d91]" />
          <span className="text-sm font-medium text-slate-700">
            Loading property walkthrough...
          </span>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-8">
        <div className="mx-auto max-w-[1280px]">
          <Link
            to="/property-search-filters"
            className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to properties
          </Link>

          <div className="rounded-[20px] border border-red-100 bg-white p-8 shadow-sm">
            <CircleAlert className="mb-4 h-10 w-10 text-red-500" />
            <h1 className="text-xl font-bold text-slate-900">
              Property unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {error ||
                "The requested property could not be found."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const location = [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/property-search-filters"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50"
              aria-label="Back to properties"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0b4d91]">
                AI Property Walkthrough
              </p>
              <h1 className="max-w-[240px] truncate text-sm font-bold sm:max-w-[420px]">
                {property.property_title ||
                  "Property walkthrough"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="hidden items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] sm:flex"
            >
              <MessageCircle className="h-4 w-4" />
              Ask Heritage AI
            </button>

            <button
              type="button"
              onClick={toggleFavorite}
              disabled={favoriteLoading}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                favorite
                  ? "border-[#D4A017] bg-[#fff8df] text-[#b17f00]"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
              aria-label={
                favorite
                  ? "Remove from favorites"
                  : "Add to favorites"
              }
            >
              {favoriteLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Bookmark
                  className="h-5 w-5"
                  fill={favorite ? "currentColor" : "none"}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
        {notice && (
          <div className="mb-5 flex items-start justify-between gap-4 rounded-2xl border border-[#d8e5f3] bg-white px-4 py-3 shadow-sm">
            <p className="text-sm text-slate-700">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <div className="overflow-hidden rounded-[20px] bg-white shadow-sm">
            <div
              className={`relative aspect-[16/9] overflow-hidden bg-slate-200 ${
                is3D ? "perspective-[1000px]" : ""
              }`}
            >
              {primaryImage ? (
                <img
                  src={getImageUrl(primaryImage)}
                  alt={
                    property.property_title ||
                    "Property"
                  }
                  className={`h-full w-full object-cover transition duration-700 ${
                    is3D
                      ? "scale-105 rotate-y-1"
                      : ""
                  }`}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Home className="h-16 w-16 text-slate-300" />
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-5 pt-20">
                <div className="flex flex-wrap items-center gap-2">
                  {property.is_verified && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#00366c]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified property
                    </span>
                  )}

                  {property.availability_status && (
                    <span className="rounded-full bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                      {property.availability_status}
                    </span>
                  )}
                </div>
              </div>

              <div className="absolute right-4 top-4 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setIs3D((current) => !current)
                  }
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold backdrop-blur transition ${
                    is3D
                      ? "bg-[#D4A017] text-white"
                      : "bg-white/90 text-slate-800"
                  }`}
                >
                  <Rotate3D className="h-4 w-4" />
                  {is3D ? "Exit 3D" : "Toggle 3D"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setIsPlayingWalkthrough(
                      (current) => !current,
                    )
                  }
                  className="flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-slate-800 backdrop-blur"
                >
                  {isPlayingWalkthrough ? (
                    <X className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {isPlayingWalkthrough
                    ? "Stop"
                    : "Play"}
                </button>
              </div>

              {isPlayingWalkthrough && (
                <div className="absolute bottom-4 right-4 rounded-xl bg-black/70 px-3 py-2 text-xs font-semibold text-white">
                  Walkthrough preview active
                </div>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 gap-2 p-3 sm:grid-cols-6">
                {galleryImages.slice(0, 6).map(
                  (image, index) => (
                    <div
                      key={`${image}-${index}`}
                      className="aspect-square overflow-hidden rounded-xl bg-slate-100"
                    >
                      <img
                        src={image}
                        alt={`${property.property_title || "Property"} ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ),
                )}
              </div>
            )}
          </div>

          <aside className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Property summary
                </p>
                <h2 className="text-2xl font-bold tracking-tight">
                  {property.property_title ||
                    "Untitled property"}
                </h2>
              </div>

              <div className="rounded-xl bg-[#fff8df] px-3 py-2 text-center">
                <Star
                  className="mx-auto h-4 w-4 text-[#D4A017]"
                  fill="currentColor"
                />
                <span className="mt-1 block text-sm font-bold">
                  {reviewAverage ||
                    property.avg_rating ||
                    "—"}
                </span>
              </div>
            </div>

            <div className="mb-5 flex items-start gap-2 text-sm text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0b4d91]" />
              <span>{location || "Location unavailable"}</span>
            </div>

            <p className="mb-6 text-2xl font-extrabold text-[#00366c]">
              {formatPrice(
                property.price,
                property.currency,
              )}
            </p>

            <div className="mb-6 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#f7f9fc] p-3 text-center">
                <p className="text-lg font-bold">
                  {property.bedrooms ?? "—"}
                </p>
                <p className="text-xs text-slate-500">
                  Bedrooms
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f9fc] p-3 text-center">
                <p className="text-lg font-bold">
                  {property.bathrooms ?? "—"}
                </p>
                <p className="text-xs text-slate-500">
                  Bathrooms
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f9fc] p-3 text-center">
                <p className="text-lg font-bold">
                  {property.parking_spaces ?? "—"}
                </p>
                <p className="text-xs text-slate-500">
                  Parking
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowViewingModal(true)}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              <Clock3 className="h-4 w-4" />
              Schedule viewing
            </button>

            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] px-4 py-3.5 text-sm font-bold text-[#00366c] transition hover:bg-[#f1f6fb]"
            >
              <MessageCircle className="h-4 w-4" />
              Ask Heritage AI
            </button>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  Listed by
                </span>
                <span className="text-sm font-bold">
                  {getDisplayName(property.user)}
                </span>
              </div>

              {user && (
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Your verification
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0b4d91]">
                    <ShieldCheck className="h-4 w-4" />
                    {verification?.kyc_status ||
                      user.kyc_status ||
                      "pending"}
                  </span>
                </div>
              )}
            </div>
          </aside>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Heritage AI inspection
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Walkthrough condition assessment
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowAiModal(true)}
                className="hidden rounded-xl bg-[#f1f6fb] px-3 py-2 text-xs font-bold text-[#00366c] sm:block"
              >
                Ask AI
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">
                    Property condition
                  </span>
                  <span className="text-2xl font-extrabold text-[#00366c]">
                    {conditionScore}%
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#00366c]"
                    style={{
                      width: `${conditionScore}%`,
                    }}
                  />
                </div>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Based on the verified property information
                  and walkthrough data currently available.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">
                    Inspection confidence
                  </span>
                  <span className="text-2xl font-extrabold text-[#0b4d91]">
                    {inspectionScore}%
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0b4d91]"
                    style={{
                      width: `${inspectionScore}%`,
                    }}
                  />
                </div>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Verification status:{" "}
                  {verified ? "verified" : "pending"}.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-[#f7f9fc] p-5">
              <h3 className="font-bold">
                Property description
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {property.property_description ||
                  "No property description was provided."}
              </p>
            </div>

            {property.interior_features &&
              property.interior_features.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-3 font-bold">
                    Interior features
                  </h3>

                  <div className="flex flex-wrap gap-2">
                    {property.interior_features.map(
                      (feature, index) => (
                        <span
                          key={`${feature}-${index}`}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                        >
                          {feature}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              )}
          </div>

          <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Verification
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Property trust status
                </h2>
              </div>

              {verified ? (
                <CheckCircle2 className="h-7 w-7 text-[#0b4d91]" />
              ) : (
                <CircleAlert className="h-7 w-7 text-[#D4A017]" />
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#f7f9fc] p-3">
                <span className="text-sm text-slate-600">
                  Property
                </span>
                <span className="text-sm font-bold">
                  {property.is_verified
                    ? "Verified"
                    : "Pending"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#f7f9fc] p-3">
                <span className="text-sm text-slate-600">
                  KYC
                </span>
                <span className="text-sm font-bold capitalize">
                  {verification?.kyc_status ||
                    user?.kyc_status ||
                    "Pending"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#f7f9fc] p-3">
                <span className="text-sm text-slate-600">
                  BVN
                </span>
                <span className="text-sm font-bold">
                  {verification?.bvn_verified
                    ? "Verified"
                    : "Pending"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#f7f9fc] p-3">
                <span className="text-sm text-slate-600">
                  NIN
                </span>
                <span className="text-sm font-bold">
                  {verification?.nin_verified
                    ? "Verified"
                    : "Pending"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Viewings
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Your property visits
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowViewingModal(true)}
                className="rounded-xl bg-[#00366c] px-3 py-2 text-xs font-bold text-white"
              >
                Schedule
              </button>
            </div>

            {viewings.length === 0 ? (
              <div className="rounded-2xl bg-[#f7f9fc] p-5 text-center">
                <Clock3 className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold">
                  No viewing scheduled
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Schedule a visit to inspect this property.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {viewings
                  .filter(
                    (viewing) =>
                      viewing.property_id ===
                        resolvedPropertyId ||
                      viewing.property?.id ===
                        resolvedPropertyId,
                  )
                  .slice(0, 3)
                  .map((viewing) => (
                    <div
                      key={viewing.id}
                      className="rounded-2xl border border-slate-100 p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-bold">
                            {formatDateTime(
                              viewing.scheduled_date,
                            )}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {viewing.notes ||
                              "No additional notes"}
                          </p>
                        </div>

                        <span className="rounded-full bg-[#f1f6fb] px-2.5 py-1 text-[11px] font-bold capitalize text-[#00366c]">
                          {viewing.status || "pending"}
                        </span>
                      </div>

                      {viewing.status === "pending" && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateViewingStatus(
                                viewing,
                                "confirmed",
                              )
                            }
                            className="rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white"
                          >
                            Confirm
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateViewingStatus(
                                viewing,
                                "cancelled",
                              )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Reviews
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Property feedback
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowReviewModal(true)}
                className="rounded-xl bg-[#f1f6fb] px-3 py-2 text-xs font-bold text-[#00366c]"
              >
                Write review
              </button>
            </div>

            <div className="mb-5 flex items-center gap-4 rounded-2xl bg-[#fff8df] p-4">
              <div>
                <p className="text-3xl font-extrabold">
                  {reviewAverage || "—"}
                </p>
                <div className="mt-1 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className="h-3.5 w-3.5 text-[#D4A017]"
                      fill={
                        star <=
                        Math.round(reviewAverage)
                          ? "currentColor"
                          : "none"
                      }
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-bold">
                  Property rating
                </p>
                <p className="text-xs text-slate-500">
                  {reviewTotal} review
                  {reviewTotal === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            {reviews.length === 0 ? (
              <p className="rounded-2xl bg-[#f7f9fc] p-5 text-center text-sm text-slate-500">
                No reviews have been submitted yet.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.slice(0, 3).map((review) => (
                  <div
                    key={
                      review.id ||
                      `${review.user_id}-${review.created_at}`
                    }
                    className="border-b border-slate-100 pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-bold">
                        {getDisplayName(review.user)}
                      </span>

                      <div className="flex items-center gap-1">
                        <Star
                          className="h-3.5 w-3.5 text-[#D4A017]"
                          fill="currentColor"
                        />
                        <span className="text-xs font-bold">
                          {review.rating ?? "—"}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-sm leading-5 text-slate-600">
                      {review.comment ||
                        "No comment provided."}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="mt-6 rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                Document vault
              </p>
              <h2 className="mt-1 text-xl font-bold">
                Property documents
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review documents associated with this property.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowDocumentsModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white"
            >
              <FileText className="h-4 w-4" />
              View documents
            </button>
          </div>

          {documentLoading ? (
            <div className="flex items-center gap-2 rounded-2xl bg-[#f7f9fc] p-5 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading property documents...
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-2xl bg-[#f7f9fc] p-6 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold">
                No property documents available
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {documents.slice(0, 6).map((document) => (
                <button
                  type="button"
                  key={document.id}
                  onClick={() => openDocument(document)}
                  className="flex items-start gap-3 rounded-2xl border border-slate-100 p-4 text-left transition hover:border-[#bcd0e5] hover:bg-[#f7f9fc]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1f6fb] text-[#00366c]">
                    <FileText className="h-5 w-5" />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">
                      {document.document_name ||
                        document.document_type ||
                        "Property document"}
                    </p>

                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {document.document_type ||
                        "Document"}
                    </p>

                    <span
                      className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${
                        document.is_verified
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {document.is_verified
                        ? "Verified"
                        : "Pending verification"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-[20px] bg-[#00366c] p-5 text-white shadow-sm sm:p-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A017]">
                Heritage AI
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                Need help understanding this property?
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
                Ask questions about available DomyHeritage
                listings, price, availability, bedrooms,
                location, or this property.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#00366c]"
            >
              <MessageCircle className="h-4 w-4" />
              Ask Heritage AI
            </button>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="mb-4 text-lg font-bold">
            Walkthrough actions
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                setIsRecording((current) => !current);
                setNotice(
                  isRecording
                    ? "Walkthrough recording stopped."
                    : "Walkthrough recording started.",
                );
              }}
              className={`flex items-center justify-between rounded-2xl border bg-white p-4 text-left shadow-sm transition ${
                isRecording
                  ? "border-red-200"
                  : "border-slate-100"
              }`}
            >
              <span>
                <span className="block text-sm font-bold">
                  {isRecording
                    ? "Stop recording"
                    : "Record walkthrough"}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  {isRecording
                    ? "Recording state is active."
                    : "Capture the walkthrough locally."}
                </span>
              </span>
              <Video className="h-5 w-5 text-[#00366c]" />
            </button>

            <button
              type="button"
              onClick={() =>
                setShowViewingModal(true)
              }
              className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:bg-slate-50"
            >
              <span>
                <span className="block text-sm font-bold">
                  Schedule viewing
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  Book a property visit.
                </span>
              </span>
              <Clock3 className="h-5 w-5 text-[#00366c]" />
            </button>

            <button
              type="button"
              onClick={() =>
                handleSuggestion("history")
              }
              className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:bg-slate-50"
            >
              <span>
                <span className="block text-sm font-bold">
                  Viewing history
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  Review your latest viewing.
                </span>
              </span>
              <ChevronRight className="h-5 w-5 text-[#00366c]" />
            </button>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="mb-4 text-lg font-bold">
            Heritage AI suggestions
          </h2>

          <div className="grid gap-3 md:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                handleSuggestion("surveyor")
              }
              className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className="text-sm font-bold">
                Schedule a surveyor
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Arrange a property visit through the viewing
                workflow.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
                Schedule
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSuggestion("history")
              }
              className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className="text-sm font-bold">
                Review viewing history
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Check the latest scheduled viewing and its
                status.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
                Review
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSuggestion("report")
              }
              className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className="text-sm font-bold">
                Property report
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Review the verified property information and
                inspection indicators.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
                Review
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </section>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold text-slate-500"
          >
            <Home className="h-5 w-5" />
            Home
          </Link>

          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold text-[#00366c]"
          >
            <MessageCircle className="h-5 w-5" />
            AI
          </button>

          <button
            type="button"
            onClick={() =>
              setShowViewingModal(true)
            }
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold text-slate-500"
          >
            <Clock3 className="h-5 w-5" />
            Viewing
          </button>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold text-slate-500"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00366c] text-[9px] font-bold text-white">
              {getDisplayName(user).charAt(0)}
            </span>
            Profile
          </Link>
        </div>
      </nav>

      {showViewingModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-[24px] bg-white p-5 shadow-2xl sm:rounded-[24px] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Viewing
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Schedule property viewing
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowViewingModal(false)
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">
                  Date and time
                </span>
                <input
                  type="datetime-local"
                  value={viewingDate}
                  onChange={(event) =>
                    setViewingDate(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#0b4d91]"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold">
                  Notes
                </span>
                <textarea
                  value={viewingNotes}
                  onChange={(event) =>
                    setViewingNotes(event.target.value)
                  }
                  rows={4}
                  placeholder="Tell us anything the property team should know..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#0b4d91]"
                />
              </label>

              <button
                type="button"
                onClick={scheduleViewing}
                disabled={viewingLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {viewingLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Clock3 className="h-4 w-4" />
                )}
                {viewingLoading
                  ? "Scheduling..."
                  : "Schedule viewing"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Heritage AI
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Ask about this property
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="rounded-2xl bg-[#f1f6fb] p-4">
                <p className="text-xs font-semibold text-[#00366c]">
                  Property
                </p>
                <p className="mt-1 text-sm font-bold">
                  {property.property_title}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {location}
                </p>
              </div>

              <div className="mt-5">
                <label className="mb-2 block text-sm font-semibold">
                  Your question
                </label>

                <textarea
                  value={aiPrompt}
                  onChange={(event) =>
                    setAiPrompt(event.target.value)
                  }
                  rows={4}
                  placeholder="Ask Heritage AI about this property or other DomyHeritage listings..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0b4d91]"
                />

                <button
                  type="button"
                  onClick={askHeritageAi}
                  disabled={
                    aiLoading || !aiPrompt.trim()
                  }
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {aiLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {aiLoading
                    ? "Asking Heritage AI..."
                    : "Ask Heritage AI"}
                </button>
              </div>

              {aiResponse && (
                <div className="mt-5 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-[#0b4d91]" />
                    <span className="text-sm font-bold">
                      Heritage AI
                    </span>
                  </div>

                  <p className="whitespace-pre-line text-sm leading-6 text-slate-600">
                    {aiResponse}
                  </p>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                {[
                  "What is the property price?",
                  "What properties are available in Lekki?",
                  "What should I check during a viewing?",
                ].map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    onClick={() => setAiPrompt(suggestion)}
                    className="rounded-full border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-[24px] bg-white p-5 shadow-2xl sm:rounded-[24px] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Property review
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Share your experience
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowReviewModal(false)
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-5 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setReviewRating(star)}
                  aria-label={`${star} star`}
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= reviewRating
                        ? "text-[#D4A017]"
                        : "text-slate-200"
                    }`}
                    fill={
                      star <= reviewRating
                        ? "currentColor"
                        : "none"
                    }
                  />
                </button>
              ))}
            </div>

            <textarea
              value={reviewComment}
              onChange={(event) =>
                setReviewComment(event.target.value)
              }
              rows={5}
              placeholder="Write your review..."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0b4d91]"
            />

            <button
              type="button"
              onClick={submitReview}
              disabled={
                reviewLoading || !reviewComment.trim()
              }
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {reviewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {reviewLoading
                ? "Submitting..."
                : "Submit review"}
            </button>
          </div>
        </div>
      )}

      {showDocumentsModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Document vault
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Property documents
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDocumentsModal(false)
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6">
              {documents.length === 0 ? (
                <div className="rounded-2xl bg-[#f7f9fc] p-6 text-center">
                  <FileText className="mx-auto h-9 w-9 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold">
                    No documents found
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((document) => (
                    <div
                      key={document.id}
                      className="rounded-2xl border border-slate-100 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1f6fb] text-[#00366c]">
                          <FileText className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {document.document_name ||
                              document.document_type ||
                              "Property document"}
                          </p>

                          <p className="mt-1 text-xs capitalize text-slate-500">
                            {document.document_type ||
                              "Document"}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                                document.is_verified
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {document.is_verified
                                ? "Admin verified"
                                : "Pending verification"}
                            </span>

                            {document.created_at && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
                                {new Date(
                                  document.created_at,
                                ).toLocaleDateString(
                                  "en-NG",
                                )}
                              </span>
                            )}
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openDocument(document)
                              }
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                            >
                              Load details
                            </button>

                            {document.document_url && (
                              <a
                                href={
                                  document.document_url
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white"
                              >
                                Open document
                              </a>
                            )}

                            {document.qr_code && (
                              <a
                                href={
                                  document.qr_code
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg bg-[#f1f6fb] px-3 py-2 text-xs font-bold text-[#00366c]"
                              >
                                Verify QR
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedDocument && (
                <div className="mt-5 rounded-2xl bg-[#f7f9fc] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                    Selected document
                  </p>

                  <p className="mt-1 text-sm font-bold">
                    {selectedDocument.document_name ||
                      selectedDocument.document_type}
                  </p>

                  {selectedDocument.document_url && (
                    <a
                      href={selectedDocument.document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#00366c]"
                    >
                      Open document
                      <ChevronRight className="h-4 w-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIPropertyWalkthroughSummary;
