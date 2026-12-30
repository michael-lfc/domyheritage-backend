import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bath,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Eye,
  Heart,
  Home,
  Image as ImageIcon,
  Info,
  MapPin,
  Maximize2,
  Phone,
  Send,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
  src?: string;
  [key: string]: unknown;
};

type PropertyAmenity = {
  id?: string;
  name?: string;
  title?: string;
  label?: string;
  [key: string]: unknown;
};

type PropertyReview = {
  id?: string;
  rating?: number | string;
  review?: string;
  comment?: string;
  message?: string;
  user?: {
    first_name?: string;
    last_name?: string;
    avatar?: string | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

type PropertyUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  avatar?: string | null;
  [key: string]: unknown;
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
  amenities?: PropertyAmenity[];
  reviews?: PropertyReview[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: PropertyUser;
  created_at?: string;
  [key: string]: unknown;
};

type InvestmentDetails = {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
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
  phone?: string;
  avatar?: string | null;
  role?: string;
  [key: string]: unknown;
};

type PropertyResponse = {
  success?: boolean;
  data?: Property;
};

type InvestmentResponse = {
  success?: boolean;
  data?: InvestmentDetails;
};

type UserResponse = {
  success?: boolean;
  data?: UserProfile;
};

type FavoriteResponse = {
  is_favorite?: boolean;
};

type FavoriteUpdateResponse = {
  message?: string;
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85";

function getImageUrl(image: PropertyImage | string | null | undefined): string {
  if (!image) return FALLBACK_IMAGE;

  if (typeof image === "string") {
    return image;
  }

  return (
    image.secure_url ||
    image.url ||
    image.image_url ||
    image.src ||
    FALLBACK_IMAGE
  );
}

function getAmenityName(amenity: PropertyAmenity | string): string {
  if (typeof amenity === "string") return amenity;

  return (
    amenity.name ||
    amenity.title ||
    amenity.label ||
    "Amenity"
  );
}

function formatPrice(
  value: string | number | undefined,
  currency = ""
): string {
  if (value === undefined || value === null || value === "") {
    return "Price unavailable";
  }

  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value).replace(/[^0-9.-]+/g, ""));

  if (Number.isFinite(numericValue)) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 0,
      }).format(numericValue);
    } catch {
      return `${currency ? `${currency} ` : ""}${numericValue.toLocaleString()}`;
    }
  }

  return `${currency ? `${currency} ` : ""}${value}`;
}

function formatCurrencyValue(
  value: string | number | undefined,
  currency = ""
): string {
  if (value === undefined || value === null || value === "") {
    return "—";
  }

  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value).replace(/[^0-9.-]+/g, ""));

  if (!Number.isFinite(numericValue)) {
    return `${currency ? `${currency} ` : ""}${value}`;
  }

  return `${currency ? `${currency} ` : ""}${numericValue.toLocaleString()}`;
}

function formatLabel(value?: string): string {
  if (!value) return "—";

  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getPropertyLocation(property: Property): string {
  return [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function getAgentName(user?: PropertyUser): string {
  if (!user) return "Property Agent";

  const name = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "Property Agent";
}

function getReviewAuthor(review: PropertyReview): string {
  const name = [
    review.user?.first_name,
    review.user?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "Verified User";
}

function getReviewRating(review: PropertyReview): number {
  const rating = Number(review.rating ?? 0);

  if (!Number.isFinite(rating)) return 0;

  return Math.max(0, Math.min(5, rating));
}

function ModalShell({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
          <h2 className="text-xl font-bold text-[#00366c]">{title}</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function MobileBottomNav() {
  const items = [
    { label: "Home", path: "/dashboard", icon: Home },
    { label: "Search", path: "/property-search-filters", icon: MapPin },
    { label: "Invest", path: "/invest", icon: CircleDollarSign },
    { label: "Wallet", path: "/wallet", icon: CircleDollarSign },
    { label: "Profile", path: "/profile", icon: Users },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 px-2 py-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-around">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className="flex min-w-[58px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium text-slate-500 transition hover:text-[#00366c]"
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#f7f9fc]">
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />
        <p className="text-sm font-medium text-slate-600">
          Preparing for DomyHeritage
        </p>
      </div>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#f7f9fc] px-5">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
          <Info size={25} />
        </div>

        <h1 className="mb-2 text-xl font-bold text-[#00366c]">
          Property unavailable
        </h1>

        <p className="mb-6 text-sm leading-6 text-slate-500">{message}</p>

        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

export default function PropertyListingDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [property, setProperty] = useState<Property | null>(null);
  const [investment, setInvestment] = useState<InvestmentDetails | null>(
    null
  );
  const [user, setUser] = useState<UserProfile | null>(null);

  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeImage, setActiveImage] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const [offerOpen, setOfferOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [investmentOpen, setInvestmentOpen] = useState(false);

  const [offerMessage, setOfferMessage] = useState("");
  const [contactMessage, setContactMessage] = useState("");

  const [offerSubmitted, setOfferSubmitted] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const loadPage = async () => {
    if (!id) {
      setError("No property ID was supplied.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const propertyResponse = await api(
        `/property/${encodeURIComponent(id)}`
      );

      const propertyPayload =
        (propertyResponse as PropertyResponse)?.data ??
        (propertyResponse as Property);

      if (!propertyPayload || typeof propertyPayload !== "object") {
        throw new Error("The property response was invalid.");
      }

      const loadedProperty = propertyPayload as Property;

      setProperty(loadedProperty);

      const [
        investmentResult,
        favoriteResult,
        userResult,
      ] = await Promise.allSettled([
        api(`/investment/property/${encodeURIComponent(id)}`),
        api(`/favorite/${encodeURIComponent(id)}`),
        api("/user/fetch-user"),
      ]);

      if (investmentResult.status === "fulfilled") {
        const payload =
          (investmentResult.value as InvestmentResponse)?.data ??
          investmentResult.value;

        if (payload && typeof payload === "object") {
          setInvestment(payload as InvestmentDetails);
        }
      } else {
        setInvestment(null);
      }

      if (favoriteResult.status === "fulfilled") {
        const payload = favoriteResult.value as FavoriteResponse;

        setIsFavorite(Boolean(payload?.is_favorite));
      }

      if (userResult.status === "fulfilled") {
        const payload =
          (userResult.value as UserResponse)?.data ??
          userResult.value;

        if (payload && typeof payload === "object") {
          setUser(payload as UserProfile);
        }
      }
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load this property.";

      setError(message || "Unable to load this property.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPage();
  }, [id]);

  const images = useMemo(() => {
    const propertyImages = property?.images ?? [];

    const normalized = propertyImages
      .map((image) => getImageUrl(image))
      .filter(Boolean);

    return normalized.length > 0 ? normalized : [FALLBACK_IMAGE];
  }, [property]);

  const location = property ? getPropertyLocation(property) : "";

  const propertyPrice = property
    ? formatPrice(property.price, property.currency)
    : "Price unavailable";

  const rating = Number(property?.avg_rating ?? 0);

  const reviewCount = property?.reviews?.length ?? 0;

  const agent = property?.user;

  const availableShares = Number(investment?.available_shares ?? 0);

  const totalShares = Number(investment?.total_shares ?? 0);

  const purchasedShares = Number(investment?.purchased_shares ?? 0);

  const percentageSold = Number(investment?.percentage_sold ?? 0);

  const investmentProgress =
    Number.isFinite(percentageSold) && percentageSold > 0
      ? Math.min(100, Math.max(0, percentageSold))
      : totalShares > 0
        ? Math.min(
            100,
            Math.max(0, (purchasedShares / totalShares) * 100)
          )
        : 0;

  const handlePreviousImage = () => {
    setActiveImage((current) =>
      current === 0 ? images.length - 1 : current - 1
    );
  };

  const handleNextImage = () => {
    setActiveImage((current) =>
      current === images.length - 1 ? 0 : current + 1
    );
  };

  const handleFavorite = async () => {
    if (!id || favoriteLoading) return;

    const nextValue = !isFavorite;

    setFavoriteLoading(true);

    try {
      const response = (await api("/favorite/add", {
        method: "POST",
        body: JSON.stringify({
          property_id: id,
          is_favorite: nextValue,
        }),
      })) as FavoriteUpdateResponse;

      setIsFavorite(nextValue);

      if (response && typeof response === "object") {
        setIsFavorite(nextValue);
      }
    } catch {
      setIsFavorite(isFavorite);
    } finally {
      setFavoriteLoading(false);
    }
  };

  const handleOfferSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    /*
     * The supplied Swagger routes contain no Make-Offer endpoint.
     * Therefore this page deliberately does not send a fake request.
     */
    setOfferSubmitted(true);
  };

  const handleContactSubmit = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    /*
     * The supplied Swagger routes contain no Contact-Agent endpoint.
     * Therefore this page deliberately does not send a fake request.
     */
    setContactSubmitted(true);
  };

  if (loading) {
    return <LoadingState />;
  }

  if (error || !property) {
    return (
      <ErrorState
        message={error || "The requested property could not be found."}
        onRetry={() => void loadPage()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-slate-800 md:pb-8">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:text-[#0b4d91]"
          >
            <ArrowLeft size={18} />
            <span className="hidden sm:inline">Back</span>
          </button>

          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Property
            </p>
            <p className="max-w-[180px] truncate text-sm font-bold text-[#00366c] sm:max-w-[320px]">
              {property.property_title || "Property Details"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleFavorite()}
            disabled={favoriteLoading}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
              isFavorite
                ? "border-red-200 bg-red-50 text-red-500"
                : "border-slate-200 bg-white text-slate-500 hover:border-[#00366c] hover:text-[#00366c]"
            }`}
            aria-label={
              isFavorite
                ? "Remove property from favorites"
                : "Add property to favorites"
            }
          >
            <Heart
              size={20}
              fill={isFavorite ? "currentColor" : "none"}
            />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="mb-6 overflow-hidden rounded-[24px] bg-white shadow-sm">
          <div className="relative h-[320px] sm:h-[430px] lg:h-[520px]">
            <img
              src={images[activeImage]}
              alt={property.property_title || "Property"}
              className="h-full w-full object-cover"
              onError={(event) => {
                event.currentTarget.src = FALLBACK_IMAGE;
              }}
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />

            <button
              type="button"
              onClick={handlePreviousImage}
              className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#00366c] shadow-lg transition hover:bg-white"
              aria-label="Previous image"
            >
              <ChevronLeft size={22} />
            </button>

            <button
              type="button"
              onClick={handleNextImage}
              className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#00366c] shadow-lg transition hover:bg-white"
              aria-label="Next image"
            >
              <ChevronRight size={22} />
            </button>

            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="absolute bottom-4 right-4 flex items-center gap-2 rounded-xl bg-black/55 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-black/70"
            >
              <Maximize2 size={17} />
              View gallery
            </button>

            <div className="absolute bottom-5 left-5 right-5 text-white">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {property.is_verified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#00366c]">
                    <ShieldCheck size={14} />
                    Verified
                  </span>
                )}

                {property.availability_status && (
                  <span className="rounded-full bg-[#00366c]/90 px-3 py-1.5 text-xs font-semibold">
                    {formatLabel(property.availability_status)}
                  </span>
                )}
              </div>

              <h1 className="max-w-3xl text-2xl font-bold leading-tight sm:text-4xl">
                {property.property_title || "Untitled Property"}
              </h1>

              {location && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-white/90 sm:text-base">
                  <MapPin size={17} />
                  {location}
                </p>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-3">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  onClick={() => setActiveImage(index)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    activeImage === index
                      ? "border-[#00366c]"
                      : "border-transparent"
                  }`}
                >
                  <img
                    src={image}
                    alt={`Property ${index + 1}`}
                    className="h-full w-full object-cover"
                    onError={(event) => {
                      event.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="mb-1 text-sm font-medium text-slate-500">
                    Asking price
                  </p>

                  <h2 className="text-3xl font-bold text-[#00366c]">
                    {propertyPrice}
                  </h2>
                </div>

                <div className="flex items-center gap-1 text-sm text-slate-500">
                  <Eye size={17} />
                  {Number(property.view_count ?? 0).toLocaleString()} views
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-[#f7f9fc] p-4">
                  <BedDouble size={20} className="mb-3 text-[#00366c]" />
                  <p className="text-xs text-slate-500">Bedrooms</p>
                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {property.bedrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f7f9fc] p-4">
                  <Bath size={20} className="mb-3 text-[#00366c]" />
                  <p className="text-xs text-slate-500">Bathrooms</p>
                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {property.bathrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f7f9fc] p-4">
                  <Car size={20} className="mb-3 text-[#00366c]" />
                  <p className="text-xs text-slate-500">Parking</p>
                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {property.parking_spaces ?? "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f7f9fc] p-4">
                  <Home size={20} className="mb-3 text-[#00366c]" />
                  <p className="text-xs text-slate-500">Type</p>
                  <p className="mt-1 truncate text-lg font-bold text-slate-800">
                    {formatLabel(property.property_type)}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#00366c]">
                    About this property
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Property information provided by DomyHeritage.
                  </p>
                </div>

                {property.property_category && (
                  <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#00366c]">
                    {formatLabel(property.property_category)}
                  </span>
                )}
              </div>

              <p className="whitespace-pre-line text-sm leading-7 text-slate-600">
                {property.property_description ||
                  "No property description is currently available."}
              </p>
            </section>

            {property.interior_features &&
              property.interior_features.length > 0 && (
                <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
                  <h2 className="mb-5 text-xl font-bold text-[#00366c]">
                    Interior features
                  </h2>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {property.interior_features.map((feature, index) => (
                      <div
                        key={`${feature}-${index}`}
                        className="flex items-center gap-3 rounded-xl bg-[#f7f9fc] p-3.5"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
                          <Check size={16} />
                        </span>

                        <span className="text-sm font-medium text-slate-700">
                          {feature}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {property.amenities && property.amenities.length > 0 && (
              <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="mb-5 text-xl font-bold text-[#00366c]">
                  Amenities
                </h2>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {property.amenities.map((amenity, index) => (
                    <div
                      key={`${getAmenityName(amenity)}-${index}`}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 p-3.5"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
                        <Check size={17} />
                      </span>

                      <span className="text-sm font-medium text-slate-700">
                        {getAmenityName(amenity)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {investment && (
              <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#D4A017]">
                      Investment
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-[#00366c]">
                      Investment opportunity
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInvestmentOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                  >
                    View investment
                    <ArrowRight size={16} />
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[#f7f9fc] p-4">
                    <p className="text-xs text-slate-500">Total shares</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {totalShares.toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#f7f9fc] p-4">
                    <p className="text-xs text-slate-500">Available</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {availableShares.toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#f7f9fc] p-4">
                    <p className="text-xs text-slate-500">Investors</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {Number(
                        investment.total_investors ?? 0
                      ).toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#f7f9fc] p-4">
                    <p className="text-xs text-slate-500">Sold</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {investmentProgress.toFixed(0)}%
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Shares sold</span>
                    <span>{investmentProgress.toFixed(0)}%</span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#D4A017] transition-all"
                      style={{ width: `${investmentProgress}%` }}
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-100 p-4">
                  <span className="text-sm text-slate-500">
                    Price per share
                  </span>

                  <span className="font-bold text-[#00366c]">
                    {formatCurrencyValue(
                      investment.price_per_share,
                      property.currency
                    )}
                  </span>
                </div>
              </section>
            )}

            <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[#00366c]">
                    Reviews
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {reviewCount} review{reviewCount === 1 ? "" : "s"}
                  </p>
                </div>

                {rating > 0 && (
                  <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-2">
                    <Star
                      size={18}
                      className="fill-[#D4A017] text-[#D4A017]"
                    />
                    <span className="font-bold text-slate-800">
                      {rating.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>

              {reviewCount === 0 ? (
                <div className="mt-5 rounded-2xl bg-[#f7f9fc] p-6 text-center">
                  <Star className="mx-auto mb-3 text-slate-300" size={28} />
                  <p className="text-sm text-slate-500">
                    No reviews are available for this property yet.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {(property.reviews ?? []).map((review, index) => {
                    const reviewRating = getReviewRating(review);

                    return (
                      <article
                        key={review.id || `review-${index}`}
                        className="rounded-2xl border border-slate-100 p-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-800">
                              {getReviewAuthor(review)}
                            </p>

                            <div className="mt-1 flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={14}
                                  className={
                                    star <= reviewRating
                                      ? "fill-[#D4A017] text-[#D4A017]"
                                      : "text-slate-200"
                                  }
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <p className="mt-4 text-sm leading-6 text-slate-600">
                          {review.comment ||
                            review.review ||
                            review.message ||
                            "No review comment provided."}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {location && (
              <section className="rounded-[20px] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="mb-5 text-xl font-bold text-[#00366c]">
                  Location
                </h2>

                <div className="overflow-hidden rounded-2xl bg-[#f7f9fc]">
                  <div className="flex min-h-[180px] flex-col items-center justify-center p-8 text-center">
                    <MapPin
                      size={34}
                      className="mb-3 text-[#00366c]"
                    />

                    <p className="max-w-xl text-sm leading-6 text-slate-600">
                      {location}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        window.open(
                          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            location
                          )}`,
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                      className="mt-5 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50"
                    >
                      Open in Google Maps
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                  Property price
                </p>

                <p className="mt-1 text-2xl font-bold text-[#00366c]">
                  {propertyPrice}
                </p>
              </div>

              <div className="space-y-3">
                <Link
                  to="/invest"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                >
                  Invest Now
                  <ArrowRight size={17} />
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setOfferSubmitted(false);
                    setOfferOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-3.5 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
                >
                  Make an Offer
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setContactSubmitted(false);
                    setContactOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  <Phone size={17} />
                  Contact Agent
                </button>

                <button
                  type="button"
                  onClick={() => void handleFavorite()}
                  disabled={favoriteLoading}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold transition ${
                    isFavorite
                      ? "bg-red-50 text-red-500 hover:bg-red-100"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Heart
                    size={17}
                    fill={isFavorite ? "currentColor" : "none"}
                  />
                  {isFavorite ? "Saved to Favorites" : "Save Property"}
                </button>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold text-slate-800">
                    {formatLabel(property.status)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-500">Availability</span>
                  <span className="font-semibold text-slate-800">
                    {formatLabel(property.availability_status)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-500">Rating</span>
                  <span className="flex items-center gap-1 font-semibold text-slate-800">
                    <Star
                      size={14}
                      className="fill-[#D4A017] text-[#D4A017]"
                    />
                    {rating > 0 ? rating.toFixed(1) : "—"}
                  </span>
                </div>
              </div>
            </div>

            {agent && (
              <div className="mt-5 rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                  Listed by
                </p>

                <div className="mt-4 flex items-center gap-3">
                  {agent.avatar ? (
                    <img
                      src={agent.avatar}
                      alt={getAgentName(agent)}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 font-bold text-[#00366c]">
                      {getAgentName(agent)
                        .slice(0, 1)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-800">
                      {getAgentName(agent)}
                    </p>

                    <p className="truncate text-xs text-slate-500">
                      {agent.email || "DomyHeritage Agent"}
                    </p>
                  </div>
                </div>

                {agent.phone && (
                  <a
                    href={`tel:${agent.phone}`}
                    className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
                  >
                    <Phone size={16} />
                    {agent.phone}
                  </a>
                )}
              </div>
            )}

            {user && (
              <div className="mt-5 rounded-[20px] border border-blue-100 bg-blue-50/60 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <div>
                    <p className="text-sm font-bold text-[#00366c]">
                      Signed in as{" "}
                      {[user.first_name, user.last_name]
                        .filter(Boolean)
                        .join(" ") || "DomyHeritage User"}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Your authenticated account is available for this
                      property session.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      <MobileBottomNav />

      {galleryOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 p-4">
          <button
            type="button"
            onClick={() => setGalleryOpen(false)}
            className="absolute right-5 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X size={22} />
          </button>

          <button
            type="button"
            onClick={handlePreviousImage}
            className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Previous image"
          >
            <ChevronLeft size={25} />
          </button>

          <div className="flex h-full w-full max-w-6xl items-center justify-center">
            <img
              src={images[activeImage]}
              alt={property.property_title || "Property"}
              className="max-h-[85vh] max-w-full rounded-xl object-contain"
              onError={(event) => {
                event.currentTarget.src = FALLBACK_IMAGE;
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleNextImage}
            className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Next image"
          >
            <ChevronRight size={25} />
          </button>

          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-xs font-semibold text-white">
            {activeImage + 1} / {images.length}
          </div>
        </div>
      )}

      {investmentOpen && investment && (
        <ModalShell
          title="Investment Details"
          onClose={() => setInvestmentOpen(false)}
        >
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#f7f9fc] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Property
              </p>

              <p className="mt-1 text-lg font-bold text-[#00366c]">
                {investment.property_title ||
                  property.property_title ||
                  "Property"}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-100 p-4">
                <p className="text-xs text-slate-500">Total shares</p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">
                  {totalShares.toLocaleString()}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 p-4">
                <p className="text-xs text-slate-500">Available shares</p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">
                  {availableShares.toLocaleString()}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 p-4">
                <p className="text-xs text-slate-500">Purchased shares</p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">
                  {purchasedShares.toLocaleString()}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 p-4">
                <p className="text-xs text-slate-500">Total investors</p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">
                  {Number(
                    investment.total_investors ?? 0
                  ).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  Price per share
                </span>

                <span className="font-bold text-[#00366c]">
                  {formatCurrencyValue(
                    investment.price_per_share,
                    property.currency
                  )}
                </span>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex justify-between text-xs font-semibold text-slate-500">
                  <span>Property sold</span>
                  <span>{investmentProgress.toFixed(0)}%</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#D4A017]"
                    style={{ width: `${investmentProgress}%` }}
                  />
                </div>
              </div>
            </div>

            <Link
              to="/invest"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Continue to Investments
              <ArrowRight size={17} />
            </Link>
          </div>
        </ModalShell>
      )}

      {offerOpen && (
        <ModalShell
          title="Make an Offer"
          onClose={() => setOfferOpen(false)}
        >
          {offerSubmitted ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
                <Check size={27} />
              </div>

              <h3 className="text-lg font-bold text-[#00366c]">
                Offer details captured
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                The current backend Swagger definition does not provide a
                Make-Offer endpoint, so no unsupported API request was sent.
              </p>

              <button
                type="button"
                onClick={() => setOfferOpen(false)}
                className="mt-6 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleOfferSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="offer-property"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Property
                </label>

                <input
                  id="offer-property"
                  value={property.property_title || ""}
                  readOnly
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="offer-message"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Offer / message
                </label>

                <textarea
                  id="offer-message"
                  value={offerMessage}
                  onChange={(event) =>
                    setOfferMessage(event.target.value)
                  }
                  rows={5}
                  placeholder="Enter your offer details..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-50"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                <Send size={17} />
                Continue
              </button>
            </form>
          )}
        </ModalShell>
      )}

      {contactOpen && (
        <ModalShell
          title="Contact Agent"
          onClose={() => setContactOpen(false)}
        >
          {contactSubmitted ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
                <Check size={27} />
              </div>

              <h3 className="text-lg font-bold text-[#00366c]">
                Message details captured
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                The current backend Swagger definition does not provide a
                Contact-Agent endpoint, so no unsupported API request was sent.
              </p>

              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="mt-6 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-5">
              <div className="rounded-2xl bg-[#f7f9fc] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Agent
                </p>

                <p className="mt-1 font-bold text-[#00366c]">
                  {getAgentName(agent)}
                </p>

                {agent?.email && (
                  <p className="mt-1 text-sm text-slate-500">
                    {agent.email}
                  </p>
                )}

                {agent?.phone && (
                  <p className="mt-1 text-sm text-slate-500">
                    {agent.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Message
                </label>

                <textarea
                  id="contact-message"
                  value={contactMessage}
                  onChange={(event) =>
                    setContactMessage(event.target.value)
                  }
                  rows={5}
                  placeholder="Enter your message..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-50"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                <Send size={17} />
                Continue
              </button>
            </form>
          )}
        </ModalShell>
      )}

      {images.length === 0 && (
        <div className="hidden">
          <ImageIcon />
        </div>
      )}
    </div>
  );
}
