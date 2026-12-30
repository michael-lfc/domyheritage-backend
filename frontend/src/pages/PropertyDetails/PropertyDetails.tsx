import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Heart,
  Loader2,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

import PropertyGallery from "./components/PropertyGallery";
import PropertySpecs from "./components/PropertySpecs";
import PropertyAmenities from "./components/PropertyAmenities";
import PropertyLocation from "./components/PropertyLocation";
import PropertyInvestmentOpportunitiesCard from "./components/PropertyInvestmentOpportunitiesCard";

import {
  fetchPropertyDetails,
  getPropertyRating,
  getPropertyReviewCount,
  getPropertyReviews,
  type PropertyApiData,
  type PropertyReviewApi,
} from "../../services/propertyDetailsApi";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if ("status" in error && (error as Error & { status?: number }).status === 404) {
      return "This property could not be found. It may have been removed or is no longer available.";
    }

    return error.message;
  }

  return "Unable to load property. Please try again.";
}

function formatPrice(property: PropertyApiData): string {
  if (property.price === undefined || property.price === null || property.price === "") {
    return "Price on request";
  }

  const amount = Number(property.price);

  if (!Number.isFinite(amount)) {
    return `${property.currency || ""} ${property.price}`.trim();
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: property.currency || "NGN",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${property.currency || "NGN"} ${amount.toLocaleString()}`;
  }
}

export default function PropertyDetails() {
  const navigate = useNavigate();
  const [paymentType, setPaymentType] = useState<
    "property_purchase" | "rent" | "investment" | "service"
  >("property_purchase");
  const { id } = useParams<{ id: string }>();

  const [property, setProperty] = useState<PropertyApiData | null>(null);
  const [reviews, setReviews] = useState<PropertyReviewApi[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);

  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [shareLoading, setShareLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rentalActionLoading, setRentalActionLoading] = useState(false);
  const [rentalActionError, setRentalActionError] = useState("");

  const isRentalProperty = ["rent", "lease"].includes(
    String(property?.property_category ?? "").trim().toLowerCase()
  );

  const handleNegotiateRent = async () => {
    if (!id || !property || !isRentalProperty || rentalActionLoading) return;

    setRentalActionLoading(true);
    setRentalActionError("");

    try {
      const response = await api<{
        data?: {
          id?: string;
          negotiation?: { id?: string };
        };
        id?: string;
        negotiation?: { id?: string };
      }>(`/booking/properties/${encodeURIComponent(id)}/negotiations`, {
        method: "POST",
      });

      const negotiation = response?.data ?? response;
      const negotiationId =
        negotiation?.negotiation?.id ?? negotiation?.id;

      if (!negotiationId) {
        throw new Error("The backend did not return a negotiation ID.");
      }

      if (!negotiationId) {
        throw new Error("The backend did not return a negotiation ID.");
      }

      navigate(
        `/negotiation-details?propertyId=${encodeURIComponent(id)}&negotiationId=${encodeURIComponent(negotiationId)}`,
      );
    } catch (requestError) {
      setRentalActionError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to start rental negotiation.",
      );
    } finally {
      setRentalActionLoading(false);
    }
  };

  const handleApplyForRent = async () => {
    if (!id || !property || !isRentalProperty || rentalActionLoading) return;

    setRentalActionLoading(true);
    setRentalActionError("");

    try {
      await api("/booking/rental-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: id }),
      });

      navigate("/tenant-dashboard");
    } catch (requestError) {
      setRentalActionError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to submit rental application.",
      );
    } finally {
      setRentalActionLoading(false);
    }
  };


  useEffect(() => {
    let cancelled = false;

    async function loadProperty() {
      if (!id) {
        setError("Property ID is missing from the URL.");
        setProperty(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setProperty(null);

      try {
        const response = await fetchPropertyDetails(id);

        if (cancelled) return;

        const propertyData = response.data;
        setProperty(propertyData);

        const propertyReviews = getPropertyReviews(propertyData);
        setReviews(propertyReviews);
        setAverageRating(getPropertyRating(propertyData));
        setReviewCount(getPropertyReviewCount(propertyData));
      } catch (requestError) {
        if (cancelled) return;

        setProperty(null);
        setError(getErrorMessage(requestError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProperty();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const displayLocation = useMemo(() => {
    if (!property) return "";

    return [
      property.address,
      property.city,
      property.state,
      property.country,
    ]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(", ");
  }, [property]);

  const displayPrice = useMemo(
    () => (property ? formatPrice(property) : ""),
    [property],
  );

  const displayImages = useMemo(() => {
    if (!property || !Array.isArray(property.images)) return [];

    return property.images
      .filter((image) => Boolean(image.image_url || image.url || image.src))
      .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)))
      .map((image, index) => ({
        src: image.image_url || image.url || image.src || "",
        alt: image.alt || `${property.property_title || "Property"} image ${index + 1}`,
      }));
  }, [property]);

  const displayAmenities = useMemo(
    () => (Array.isArray(property?.amenities) ? property.amenities : []),
    [property],
  );

  const handleShare = async () => {
    if (!property || shareLoading) return;

    setShareLoading(true);
    setCopied(false);

    try {
      const shareUrl = window.location.href;

      if (typeof navigator.share === "function") {
        await navigator.share({
          title: property.property_title,
          text: `Take a look at ${property.property_title} on DomyHeritage.`,
          url: shareUrl,
        });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
        return;
      }

      const textArea = document.createElement("textarea");
      textArea.value = shareUrl;
      textArea.setAttribute("readonly", "");
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.select();

      const successful = document.execCommand("copy");
      document.body.removeChild(textArea);

      if (!successful) throw new Error("Copying the property link failed.");

      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") {
        return;
      }

      console.error("Unable to share property:", shareError);
    } finally {
      setShareLoading(false);
    }
  };

  const handleInvest = () => {
    if (!id || !property) return;

    const propertyPrice = Number(property.price);
    const amount =
      property.price !== undefined &&
      property.price !== null &&
      String(property.price).trim() !== "" &&
      Number.isFinite(propertyPrice) &&
      propertyPrice > 0
        ? propertyPrice
        : "";

    const currency =
      (property as PropertyApiData & { currency?: string }).currency || "NGN";

    const propertyTitle = property.property_title || "Property";

    const params = new URLSearchParams({
      propertyId: id,
      type: paymentType,
      currency,
      title: propertyTitle,
    });

    // Only property purchases use the property's sale price.
    if (paymentType === "property_purchase" && amount !== "") {
      params.set("amount", String(amount));
    }

    const navigationState = {
      propertyId: id,
      property,
      propertyTitle,
      currency,
      paymentType,
      ...(paymentType === "property_purchase" ? { amount } : {}),
    };

    switch (paymentType) {
      // Temporarily disabled rent navigation.
      // case "rent":
      //   navigate(`/rent-payment?${params.toString()}`, {
      //     state: navigationState,
      //   });
      //   return;

      case "investment":
        navigate(`/investment-checkout?${params.toString()}`, {
          state: navigationState,
        });
        return;

      case "service":
        navigate(`/payment?${params.toString()}`, {
          state: navigationState,
        });
        return;

      case "property_purchase":
      default:
        navigate(`/payment?${params.toString()}`, {
          state: navigationState,
        });
    }
  };

  const handleTour = () => {
    if (!id || !property) return;

    navigate(`/3d-home-tour?propertyId=${encodeURIComponent(id)}`, {
      state: {
        propertyId: id,
        property,
        images: displayImages,
      },
    });
  };

  const handleRetry = () => {
    if (!id) {
      navigate("/property-search-filters");
      return;
    }

    setLoading(true);
    setError(null);

    void fetchPropertyDetails(id)
      .then((response) => {
        const propertyData = response.data;
        setProperty(propertyData);

        const propertyReviews = getPropertyReviews(propertyData);
        setReviews(propertyReviews);
        setAverageRating(getPropertyRating(propertyData));
        setReviewCount(getPropertyReviewCount(propertyData));
      })
      .catch((requestError: unknown) => {
        setProperty(null);
        setError(getErrorMessage(requestError));
      })
      .finally(() => setLoading(false));
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="flex items-center gap-3 text-[#00366c]">
          <Loader2 size={24} className="animate-spin" />
          <span className="font-semibold">Loading property...</span>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c]/10">
          <MapPin size={26} className="text-[#00366c]" />
        </div>

        <h1 className="mt-5 text-xl font-bold text-[#00366c]">
          Unable to load property
        </h1>

        <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
          {error || "Property not found."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
          >
            Go Back
          </button>

          <button
            type="button"
            onClick={handleRetry}
            className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#00366c]/20 hover:bg-[#0b4d91]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
          >
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              disabled={shareLoading}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#00366c] shadow-sm hover:bg-slate-50 disabled:opacity-60"
              aria-label={copied ? "Property link copied" : "Share property"}
              title={copied ? "Property link copied" : "Share property"}
            >
              {shareLoading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : copied ? (
                <Check size={18} />
              ) : (
                <Share2 size={18} />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLiked((current) => !current)}
              className={`flex h-10 w-10 items-center justify-center rounded-full border bg-white shadow-sm ${
                liked
                  ? "border-[#00366c] text-[#00366c]"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
              aria-label={liked ? "Remove temporary favorite" : "Mark as a temporary favorite"}
              title="Temporary favorite; persistent wishlist API is not in the supplied contract"
            >
              <Heart size={18} fill={liked ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <PropertyGallery images={displayImages} />

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          <main className="min-w-0 space-y-10 lg:col-span-8">
            <section>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {property.property_type && (
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                    {property.property_type}
                  </span>
                )}

                {property.property_category && (
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                    {property.property_category}
                  </span>
                )}

                {property.is_verified && (
                  <span className="flex items-center gap-1 rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-semibold text-[#00366c]">
                    <ShieldCheck size={13} />
                    Verified
                  </span>
                )}
              </div>

              <h1 className="break-words text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
                {property.property_title}
              </h1>

              {displayLocation && (
                <div className="mt-3 flex items-start gap-2 text-sm text-slate-500">
                  <MapPin size={18} className="mt-0.5 shrink-0 text-[#00366c]" />
                  <span>{displayLocation}</span>
                </div>
              )}

              {reviewCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById("property-reviews")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    })
                  }
                  className="mt-4 flex items-center gap-2 text-sm hover:opacity-80"
                  aria-label="View property reviews"
                >
                  <span className="flex items-center gap-1 text-[#735c00]">
                    <Star size={16} fill="currentColor" />
                    <span className="font-semibold">{averageRating.toFixed(1)}</span>
                  </span>
                  <span className="text-slate-400">
                    ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                  </span>
                </button>
              )}
            </section>

            <PropertySpecs property={property} />

            <section>
              <h2 className="mb-4 text-xl font-bold text-[#00366c]">
                About this Property
              </h2>
              <div className="space-y-4 text-sm leading-7 text-slate-600 md:text-base">
                <p>
                  {property.property_description ||
                    "No description is currently available for this property."}
                </p>
              </div>
            </section>

            <PropertyAmenities
              amenities={displayAmenities}
              property={property}
            />

            <PropertyLocation property={property} />

            {reviews.length > 0 && (
              <section id="property-reviews" className="scroll-mt-24">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#00366c]">Reviews</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {reviewCount} customer {reviewCount === 1 ? "review" : "reviews"}
                    </p>
                  </div>

                  {averageRating > 0 && (
                    <div className="flex items-center gap-1 text-[#735c00]">
                      <Star size={18} fill="currentColor" />
                      <span className="font-bold">{averageRating.toFixed(1)}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {reviews.map((review, index) => {
                    const reviewerName = [
                      review.user?.first_name,
                      review.user?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") || "Customer";

                    const reviewDate = review.created_at
                      ? new Date(review.created_at).toLocaleDateString()
                      : "";

                    return (
                      <article
                        key={review.id || `${review.created_at}-${index}`}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-800">{reviewerName}</p>
                            <div className="mt-1 flex items-center gap-1 text-[#735c00]">
                              <Star size={14} fill="currentColor" />
                              <span className="text-xs font-semibold">
                                {Number(review.rating || 0)}
                              </span>
                            </div>
                          </div>

                          {reviewDate && (
                            <time className="text-xs text-slate-400">
                              {reviewDate}
                            </time>
                          )}
                        </div>

                        {review.comment && (
                          <p className="mt-3 text-sm leading-6 text-slate-600">
                            {review.comment}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </main>

          <aside className="lg:col-span-4">
            <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <label
                htmlFor="property-payment-type"
                className="mb-2 block text-sm font-semibold text-[#00366c]"
              >
                What would you like to do?
              </label>
              <select
                id="property-payment-type"
                value={paymentType}
                onChange={(event) =>
                  setPaymentType(
                    event.target.value as
                      | "property_purchase"
                      | "rent"
                      | "investment"
                      | "service",
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
              >
                <option value="property_purchase">Buy property</option>
                {/* Temporarily disabled: <option value="rent">Rent property</option> */}
                <option value="investment">Invest in property</option>
                <option value="service">Pay for a service</option>
              </select>
            </div>
            {isRentalProperty && (
            <div className="mb-4 rounded-2xl border border-[#00366c]/15 bg-white p-4 shadow-sm">
              <h3 className="text-base font-bold text-[#00366c]">
                Interested in renting this property?
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Start a rental price negotiation or submit an application at the listed rental terms.
              </p>

              {rentalActionError && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {rentalActionError}
                </p>
              )}

              <div className="mt-4 grid gap-2">
                <button
                  type="button"
                  disabled={rentalActionLoading}
                  onClick={() => void handleNegotiateRent()}
                  className="w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:opacity-50"
                >
                  {rentalActionLoading ? "Please wait..." : "Negotiate rental price"}
                </button>

                <button
                  type="button"
                  disabled={rentalActionLoading}
                  onClick={() => void handleApplyForRent()}
                  className="w-full rounded-xl border border-[#00366c] px-4 py-3 text-sm font-bold text-[#00366c] hover:bg-[#00366c]/5 disabled:opacity-50"
                >
                  Apply at listed rental price
                </button>
              </div>
            </div>
            )}

            <div className="lg:sticky lg:top-24">
              <PropertyInvestmentOpportunitiesCard
                property={property}
                onInvest={handleInvest}
                onTour={handleTour}
              />
            </div>
          </aside>
        </div>
      </div>

      <section className="mx-auto mt-10 max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#00366c]/10 bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#07111f] p-6 text-white shadow-xl sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-4 -top-8 h-40 w-40 rounded-full border border-white/10" />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#ffc641]/30 bg-[#ffc641]/10 px-3 py-1.5 text-xs font-semibold text-[#ffc641]">
                <Sparkles size={15} />
                Interactive property experience
              </span>

              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Explore the details beyond the listing
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-white/75 sm:text-base">
                Explore material finishes, review material information, and
                discover more about this property with the AR Detail Deep Dive
                experience.
              </p>

              <p className="mt-3 break-words text-sm font-semibold text-white/90">
                {property.property_title || "Selected property"}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  `/ar-detail-deep-dive?propertyId=${encodeURIComponent(id || property.id)}`,
                  {
                    state: {
                      propertyId: id || property.id,
                      property,
                    },
                  },
                )
              }
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-6 py-3 text-sm font-bold text-[#07111f] shadow-lg transition hover:bg-[#f5b923] focus:outline-none focus:ring-2 focus:ring-[#ffc641] focus:ring-offset-2 focus:ring-offset-[#00366c] active:scale-[0.98]"
            >
              <Sparkles size={18} />
              Open AR Detail Deep Dive
            </button>
          </div>
        </div>
      </section>

      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 p-3 shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-slate-500">
              Property price
            </span>
            <span className="block max-w-[48vw] truncate text-lg font-bold text-[#00366c]">
              {displayPrice}
            </span>
          </div>

          <button
            type="button"
            onClick={handleInvest}
            className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 font-semibold text-white shadow-lg shadow-[#00366c]/20 transition hover:bg-[#0b4d91] active:scale-[0.98]"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
