import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Calculator,
  Expand,
  Heart,
  MapPin,
  MessageCircle,
  Share2,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
  [key: string]: unknown;
}

interface PropertyAmenity {
  id?: string;
  name?: string;
  title?: string;
  [key: string]: unknown;
}

interface PropertyReview {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    avatar?: string;
  };
}

interface PropertyUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  avatar?: string;
  role?: string;
  [key: string]: unknown;
}

interface Property {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price: string | number;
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
  amenities?: PropertyAmenity[];
  reviews?: PropertyReview[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: PropertyUser;
  created_at?: string;
}

interface PropertyResponse {
  success?: boolean;
  data: Property;
}

interface FavoriteResponse {
  is_favorite: boolean;
}

interface FavoriteUpdateResponse {
  message: string;
}

interface ReviewResponse {
  data: PropertyReview[];
  avg_rating?: number;
  total?: number;
}

interface ViewingResponse {
  message: string;
  viewing: {
    id: string;
    user_id: string;
    property_id: string;
    scheduled_date: string;
    status: string;
    notes?: string;
  };
}

function StatCard({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof BedDouble;
  value: string;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4">
      <div className="rounded-lg bg-[#eceef1] p-2.5 text-[#00366c]">
        <Icon size={21} />
      </div>
      <div>
        <p className="text-xl font-semibold leading-none text-[#191c1e]">
          {value}
        </p>
        <p className="mt-1 text-xs font-medium text-[#424751]">{label}</p>
      </div>
    </div>
  );
}

function getImageUrl(image: PropertyImage): string | null {
  if (typeof image === "string") {
    return image;
  }

  return (
    image.url ||
    image.image_url ||
    image.secure_url ||
    (typeof image["path"] === "string" ? image["path"] : null)
  );
}

export default function ListingDetails() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [property, setProperty] = useState<Property | null>(null);
  const [reviews, setReviews] = useState<PropertyReview[]>([]);
  const [favorite, setFavorite] = useState(false);

  const [activeImage, setActiveImage] = useState(0);
  const [showGallery, setShowGallery] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [viewingLoading, setViewingLoading] = useState(false);

  const [error, setError] = useState("");
  const [viewingMessage, setViewingMessage] = useState("");

  const [showViewingModal, setShowViewingModal] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [viewingNotes, setViewingNotes] = useState("");

  const [price, setPrice] = useState(3450000);

  useEffect(() => {
    if (!id) {
      setError("Property ID is missing.");
      setLoading(false);
      return;
    }

    const loadProperty = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api<PropertyResponse>(`/property/${id}`);

        setProperty(response.data);

        const numericPrice = Number(response.data.price);
        if (Number.isFinite(numericPrice) && numericPrice > 0) {
          setPrice(numericPrice);
        }

        if (response.data.reviews) {
          setReviews(response.data.reviews);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load property details.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadProperty();
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const loadFavoriteStatus = async () => {
      try {
        const response = await api<FavoriteResponse>(`/favorite/${id}`);
        setFavorite(Boolean(response.is_favorite));
      } catch {
        /*
         * Favorite status is not allowed to break the property page.
         * This can happen when the user is not authenticated.
         */
      }
    };

    loadFavoriteStatus();
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const loadReviews = async () => {
      try {
        const response = await api<ReviewResponse>(`/review/property/${id}`);
        setReviews(response.data || []);
      } catch {
        /*
         * Reviews are supplementary to the property details.
         */
      }
    };

    loadReviews();
  }, [id]);

  const galleryImages = useMemo(() => {
    const images =
      property?.images
        ?.map(getImageUrl)
        .filter((image): image is string => Boolean(image)) || [];

    return images;
  }, [property]);

  const features = useMemo(() => {
    const propertyFeatures = property?.interior_features || [];

    if (propertyFeatures.length > 0) {
      return propertyFeatures;
    }

    return (
      property?.amenities
        ?.map((amenity) => amenity.name || amenity.title)
        .filter((value): value is string => Boolean(value)) || []
    );
  }, [property]);

  const propertyPrice = useMemo(() => {
    if (!property) return "";

    const numericPrice = Number(property.price);

    if (!Number.isFinite(numericPrice)) {
      return `${property.currency || ""} ${property.price}`.trim();
    }

    return `${property.currency || "$"}${numericPrice.toLocaleString()}`;
  }, [property]);

  const location = useMemo(() => {
    if (!property) return "";

    return [property.address, property.city, property.state, property.country]
      .filter(Boolean)
      .join(", ");
  }, [property]);

  const agentName = useMemo(() => {
    if (!property?.user) return "Property Agent";

    return [property.user.first_name, property.user.last_name]
      .filter(Boolean)
      .join(" ") || "Property Agent";
  }, [property]);

  const nextImage = () => {
    if (!galleryImages.length) return;

    setActiveImage((current) => (current + 1) % galleryImages.length);
  };

  const previousImage = () => {
    if (!galleryImages.length) return;

    setActiveImage(
      (current) =>
        (current - 1 + galleryImages.length) % galleryImages.length,
    );
  };

  const toggleFavorite = async () => {
    if (!id || favoriteLoading) return;

    const nextFavorite = !favorite;

    try {
      setFavoriteLoading(true);

      await api<FavoriteUpdateResponse>("/favorite/add", {
        method: "POST",
        body: JSON.stringify({
          property_id: id,
          is_favorite: nextFavorite,
        }),
      });

      setFavorite(nextFavorite);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update favorite status.",
      );
    } finally {
      setFavoriteLoading(false);
    }
  };

  const scheduleViewing = async () => {
    if (!id) return;

    if (!scheduledDate) {
      setViewingMessage("Please select a date and time.");
      return;
    }

    try {
      setViewingLoading(true);
      setViewingMessage("");

      const response = await api<ViewingResponse>("/viewing/schedule", {
        method: "POST",
        body: JSON.stringify({
          property_id: id,
          scheduled_date: new Date(scheduledDate).toISOString(),
          notes: viewingNotes.trim() || undefined,
        }),
      });

      setViewingMessage(
        response.message || "Viewing scheduled successfully.",
      );

      setScheduledDate("");
      setViewingNotes("");
    } catch (err) {
      setViewingMessage(
        err instanceof Error
          ? err.message
          : "Unable to schedule the property viewing.",
      );
    } finally {
      setViewingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#c2c6d2] border-t-[#00366c]" />
          <p className="mt-4 text-sm font-medium text-[#424751]">
            Loading property...
          </p>
        </div>
      </div>
    );
  }

  if (error && !property) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f9fc] px-5 text-center">
        <h1 className="text-2xl font-bold text-[#00366c]">
          Unable to load property
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#424751]">{error}</p>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-6 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white"
        >
          Go Back
        </button>
      </div>
    );
  }

  if (!property) {
    return null;
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] pb-28 text-[#191c1e]">
      {/* Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 backdrop-blur-xl md:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1]"
            aria-label="Go back"
          >
            <ArrowLeft size={21} />
          </button>

          <h1 className="text-xl font-bold text-[#00366c]">
            DomyHeritage
          </h1>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="rounded-full p-2.5 text-[#424751] transition hover:bg-[#eceef1]"
            aria-label="Share property"
            onClick={async () => {
              try {
                await navigator.share({
                  title: property.property_title,
                  text: property.property_title,
                  url: window.location.href,
                });
              } catch {
                /*
                 * User cancelled share or browser does not support Web Share.
                 */
              }
            }}
          >
            <Share2 size={19} />
          </button>

          <button
            type="button"
            onClick={toggleFavorite}
            disabled={favoriteLoading}
            className={`rounded-full p-2.5 transition ${
              favorite
                ? "text-[#ba1a1a]"
                : "text-[#424751] hover:bg-[#eceef1]"
            }`}
            aria-label={
              favorite ? "Remove from favorites" : "Add to favorites"
            }
          >
            <Heart size={20} fill={favorite ? "currentColor" : "none"} />
          </button>
        </div>
      </header>

      {error && (
        <div className="mx-auto max-w-[1280px] px-5 pt-4 md:px-10">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        </div>
      )}

      {/* Gallery */}
      <section className="relative h-[380px] w-full overflow-hidden md:h-[560px]">
        {galleryImages.length > 0 ? (
          <>
            <div className="absolute inset-0 flex">
              <div className="h-full w-full md:w-2/3">
                <img
                  src={galleryImages[activeImage]}
                  alt={property.property_title}
                  className="h-full w-full object-cover transition duration-500"
                />
              </div>

              {galleryImages.length > 1 && (
                <div className="hidden h-full w-1/3 grid-rows-2 gap-1 pl-1 md:grid">
                  <img
                    src={galleryImages[1]}
                    alt={`${property.property_title} interior`}
                    className="h-full w-full object-cover"
                  />

                  <button
                    type="button"
                    onClick={() => setShowGallery(true)}
                    className="relative overflow-hidden"
                  >
                    <img
                      src={galleryImages[2] || galleryImages[0]}
                      alt={`${property.property_title} gallery`}
                      className="h-full w-full object-cover"
                    />

                    {galleryImages.length > 3 && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-lg font-semibold text-white transition hover:bg-black/25">
                        +{galleryImages.length - 3} Photos
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2 md:hidden">
              {galleryImages.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={`h-2 w-2 rounded-full ${
                    index === activeImage ? "bg-white" : "bg-white/40"
                  }`}
                  aria-label={`View image ${index + 1}`}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center bg-[#e6e8eb]">
            <Building2 size={64} className="text-[#00366c]/40" />
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGallery(true)}
          className="absolute bottom-5 right-5 flex items-center gap-2 rounded-full bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#261a00] shadow-lg transition hover:scale-[1.02]"
        >
          <Expand size={18} />
          View Gallery
        </button>
      </section>

      {/* Content */}
      <main className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-5 py-8 md:px-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          {/* Property heading */}
          <section>
            <div className="mb-3 flex flex-wrap gap-2">
              {property.is_verified && (
                <span className="flex items-center gap-1 rounded bg-[#00366c] px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  <CheckCircle2 size={12} />
                  Verified
                </span>
              )}

              {property.property_category && (
                <span className="rounded bg-[#e0e3e6] px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-[#424751]">
                  {property.property_category}
                </span>
              )}

              {property.availability_status && (
                <span className="rounded bg-[#ffc641] px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-[#261a00]">
                  {property.availability_status}
                </span>
              )}
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
              {property.property_title}
            </h2>

            {location && (
              <div className="mt-3 flex items-center gap-1.5 text-[#424751]">
                <MapPin size={19} />
                <span>{location}</span>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold text-[#795900] md:text-3xl">
                {propertyPrice}
              </span>

              {property.avg_rating !== undefined && (
                <span className="rounded-full bg-[#ffc641] px-3 py-1 text-xs font-bold text-[#261a00]">
                  ★ {Number(property.avg_rating).toFixed(1)} Rating
                </span>
              )}
            </div>
          </section>

          {/* Stats */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard
              icon={BedDouble}
              value={String(property.bedrooms ?? 0)}
              label="Bedrooms"
            />

            <StatCard
              icon={Bath}
              value={String(property.bathrooms ?? 0)}
              label="Bathrooms"
            />

            <StatCard
              icon={Building2}
              value={
                typeof property.property_type === "string"
                  ? property.property_type
                  : "Property"
              }
              label="Property Type"
            />

            <StatCard
              icon={Car}
              value={String(property.parking_spaces ?? 0)}
              label="Parking"
            />
          </section>

          {/* Information */}
          <section>
            <h3 className="mb-4 text-2xl font-semibold text-[#00366c]">
              Property Information
            </h3>

            <div className="overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white">
              <div className="p-6">
                <p
                  className={`leading-7 text-[#424751] ${
                    expanded ? "" : "line-clamp-3"
                  }`}
                >
                  {property.property_description ||
                    "No property description is available."}
                </p>

                {property.property_description &&
                  property.property_description.length > 250 && (
                    <button
                      type="button"
                      onClick={() => setExpanded(!expanded)}
                      className="mt-4 flex items-center gap-1 text-sm font-semibold text-[#00366c]"
                    >
                      {expanded ? "Show less" : "Read full description"}

                      <ChevronDown
                        size={17}
                        className={`transition ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
              </div>

              {features.length > 0 && (
                <div className="border-t border-[#c2c6d2] p-6">
                  <h4 className="mb-4 text-sm font-bold text-[#191c1e]">
                    Key Features
                  </h4>

                  <ul className="grid gap-3 md:grid-cols-2">
                    {features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-center gap-2 text-sm text-[#424751]"
                      >
                        <CheckCircle2
                          size={18}
                          className="shrink-0 text-[#00366c]"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Reviews */}
          {reviews.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-2xl font-semibold text-[#00366c]">
                  Reviews
                </h3>

                {property.avg_rating !== undefined && (
                  <span className="text-sm font-semibold text-[#795900]">
                    ★ {Number(property.avg_rating).toFixed(1)} ·{" "}
                    {reviews.length} reviews
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {reviews.map((review) => {
                  const reviewerName =
                    [review.user?.first_name, review.user?.last_name]
                      .filter(Boolean)
                      .join(" ") || "User";

                  return (
                    <div
                      key={review.id}
                      className="rounded-2xl border border-[#c2c6d2] bg-white p-5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#00366c]">
                            {reviewerName}
                          </p>

                          <p className="text-xs text-[#424751]">
                            {new Date(
                              review.created_at,
                            ).toLocaleDateString()}
                          </p>
                        </div>

                        <span className="text-sm font-bold text-[#795900]">
                          ★ {review.rating}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-6 text-[#424751]">
                        {review.comment}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Agent */}
          <section className="flex flex-col items-center gap-5 rounded-2xl border border-[#c2c6d2] bg-white p-6 md:flex-row">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[#eceef1] bg-[#e6e8eb]">
              {property.user?.avatar ? (
                <img
                  src={property.user.avatar}
                  alt={agentName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound size={42} className="text-[#00366c]" />
              )}
            </div>

            <div className="flex-1 text-center md:text-left">
              <h4 className="text-xl font-semibold text-[#00366c]">
                {agentName}
              </h4>

              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#424751]">
                {property.user?.role || "Property Agent"}
              </p>

              {property.is_verified && (
                <div className="mt-2 flex items-center justify-center gap-1 text-[#795900] md:justify-start">
                  <CheckCircle2 size={16} />
                  <span className="text-xs font-bold">
                    Verified Agent
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="w-full rounded-xl border-2 border-[#00366c] px-6 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] md:w-auto"
            >
              View Profile
            </button>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="sticky top-24 space-y-6">
            {/* Mortgage */}
            <section className="rounded-3xl border-2 border-[#00366c]/10 bg-white p-6 shadow-sm">
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-[#0b4d91] p-2.5 text-white">
                  <Calculator size={20} />
                </div>

                <h3 className="text-xl font-semibold text-[#00366c]">
                  Mortgage Calc
                </h3>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="mb-2 flex justify-between text-xs font-semibold">
                    <label className="uppercase tracking-wider text-[#424751]">
                      Property Price
                    </label>

                    <span className="text-[#00366c]">
                      {property.currency || "$"}
                      {price.toLocaleString()}
                    </span>
                  </div>

                  <input
                    type="range"
                    min="500000"
                    max="10000000"
                    step="50000"
                    value={price}
                    onChange={(event) =>
                      setPrice(Number(event.target.value))
                    }
                    className="w-full accent-[#00366c]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#424751]">
                      Down Payment
                    </label>

                    <div className="rounded-xl bg-[#eceef1] px-4 py-3 text-sm font-semibold text-[#00366c]">
                      20%
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#424751]">
                      Interest Rate
                    </label>

                    <div className="rounded-xl bg-[#eceef1] px-4 py-3 text-sm font-semibold text-[#00366c]">
                      5.2%
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#c2c6d2]/40 bg-[#f2f4f7] p-4 text-center">
                  <p className="text-xs font-medium uppercase tracking-widest text-[#424751]">
                    Est. Monthly Payment
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#00366c]">
                    {(
                      (price * 0.8 * (0.052 / 12) *
                        Math.pow(1 + 0.052 / 12, 360)) /
                      (Math.pow(1 + 0.052 / 12, 360) - 1)
                    ).toLocaleString(undefined, {
                      maximumFractionDigits: 0,
                    })}

                    <span className="text-sm font-normal text-[#424751]">
                      /mo
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] py-4 text-sm font-bold text-white shadow-md transition hover:bg-[#0b4d91] active:scale-[0.98]"
                >
                  <CircleDollarSign size={18} />
                  Get Pre-Approved
                </button>
              </div>
            </section>

            {/* Location */}
            <section className="overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white">
              <div className="flex items-center justify-between border-b border-[#c2c6d2] p-4">
                <h4 className="text-sm font-bold text-[#00366c]">
                  Location
                </h4>

                {property.view_count !== undefined && (
                  <span className="text-xs font-bold text-[#795900]">
                    {property.view_count.toLocaleString()} views
                  </span>
                )}
              </div>

              <div className="relative h-48 overflow-hidden bg-[#e6e8eb]">
                <div className="absolute inset-0 bg-[linear-gradient(135deg,#d8dadd_25%,transparent_25%),linear-gradient(45deg,#eceef1_25%,transparent_25%),linear-gradient(135deg,transparent_75%,#e0e3e6_75%),linear-gradient(45deg,transparent_75%,#d8dadd_75%)] bg-[length:42px_42px] bg-[position:0_0,0_21px,21px_-21px,-21px_0px]" />

                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#00366c] p-3 text-white shadow-lg">
                  <MapPin size={24} />
                </div>
              </div>

              <div className="p-4">
                <p className="text-sm text-[#424751]">
                  {location || "Location unavailable"}
                </p>
              </div>
            </section>
          </div>
        </aside>
      </main>

      {/* Sticky Actions */}
      <footer className="fixed bottom-0 left-0 z-50 w-full border-t border-[#c2c6d2] bg-white/90 p-3 shadow-[0_-10px_30px_rgba(0,0,0,0.05)] backdrop-blur-xl md:p-4">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
          <div className="hidden md:block">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#424751]">
              Property Ref
            </p>

            <p className="text-sm font-semibold text-[#00366c]">
              {property.id}
            </p>
          </div>

          <div className="flex flex-1 gap-3 md:flex-none">
            <button
              type="button"
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] px-4 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] md:w-56"
            >
              <MessageCircle size={18} />
              <span>Chat Agent</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewingMessage("");
                setShowViewingModal(true);
              }}
              className="flex h-12 flex-[1.5] items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-[#0b4d91] active:scale-[0.98] md:w-64 md:flex-none"
            >
              <CalendarDays size={18} />
              <span>Schedule Inspection</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Viewing Modal */}
      {showViewingModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-[#00366c]">
                  Schedule Inspection
                </h3>
                <p className="mt-1 text-sm text-[#424751]">
                  Choose your preferred date and time.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowViewingModal(false)}
                className="rounded-full p-2 text-[#424751] hover:bg-[#eceef1]"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="scheduled-date"
                  className="mb-2 block text-sm font-semibold text-[#424751]"
                >
                  Date & Time
                </label>

                <input
                  id="scheduled-date"
                  type="datetime-local"
                  value={scheduledDate}
                  onChange={(event) =>
                    setScheduledDate(event.target.value)
                  }
                  min={new Date().toISOString().slice(0, 16)}
                  className="w-full rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm outline-none focus:border-[#00366c]"
                />
              </div>

              <div>
                <label
                  htmlFor="viewing-notes"
                  className="mb-2 block text-sm font-semibold text-[#424751]"
                >
                  Notes
                </label>

                <textarea
                  id="viewing-notes"
                  value={viewingNotes}
                  onChange={(event) =>
                    setViewingNotes(event.target.value)
                  }
                  placeholder="Any special instructions?"
                  rows={4}
                  className="w-full resize-none rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm outline-none focus:border-[#00366c]"
                />
              </div>

              {viewingMessage && (
                <div className="rounded-xl bg-[#f2f4f7] px-4 py-3 text-sm text-[#424751]">
                  {viewingMessage}
                </div>
              )}

              <button
                type="button"
                onClick={scheduleViewing}
                disabled={viewingLoading}
                className="flex w-full items-center justify-center rounded-xl bg-[#00366c] py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {viewingLoading
                  ? "Scheduling..."
                  : "Confirm Inspection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Modal */}
      {showGallery && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
          <button
            type="button"
            onClick={() => setShowGallery(false)}
            className="absolute right-5 top-5 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X size={24} />
          </button>

          <button
            type="button"
            onClick={previousImage}
            className="absolute left-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
            aria-label="Previous image"
          >
            <ChevronLeft size={28} />
          </button>

          {galleryImages.length > 0 && (
            <img
              src={galleryImages[activeImage]}
              alt={`${property.property_title} gallery`}
              className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
            />
          )}

          <button
            type="button"
            onClick={nextImage}
            className="absolute right-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
            aria-label="Next image"
          >
            <ChevronRight size={28} />
          </button>

          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
            {galleryImages.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveImage(index)}
                className={`h-2.5 w-2.5 rounded-full ${
                  index === activeImage ? "bg-white" : "bg-white/40"
                }`}
                aria-label={`Select image ${index + 1}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
