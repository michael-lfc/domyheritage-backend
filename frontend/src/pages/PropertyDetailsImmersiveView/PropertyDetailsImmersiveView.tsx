import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchPropertyDetails,
  fetchPropertyFavorite,
  fetchPropertyInvestmentDetails,
  updatePropertyFavorite,
  type InvestmentDetails,
  type PropertyDetailsData,
} from "../../services/propertyDetailsImmersiveViewApi";

type PropertyViewData = {
  id: string;
  name: string;
  location: string;
  country: string;
  price: string;
  currency: string;
  bedrooms: string;
  bathrooms: string;
  parkingSpaces: string;
  status: string;
  availabilityStatus: string;
  propertyType: string;
  category: string;
  image: string;
  images: string[];
  description: string;
  rating: number;
  viewCount: number;
  verified: boolean;
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=2200&q=90";

const FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1400&q=85",
];

function Icon({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`material-symbols-outlined select-none ${className}`}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

function getImageUrl(image: unknown): string | null {
  if (typeof image === "string") {
    return image;
  }

  if (!image || typeof image !== "object") {
    return null;
  }

  const value = image as Record<string, unknown>;

  const possibleUrl =
    value.url ??
    value.image_url ??
    value.secure_url ??
    value.src ??
    value.path;

  return typeof possibleUrl === "string" && possibleUrl
    ? possibleUrl
    : null;
}

function formatMoney(
  price: string | number,
  currency: string,
): string {
  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price).replace(/,/g, ""));

  if (!Number.isFinite(numericPrice)) {
    return `${currency} ${price}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency:
        currency && currency.length === 3
          ? currency
          : "NGN",
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency} ${numericPrice.toLocaleString()}`;
  }
}

function toPropertyViewData(
  property: PropertyDetailsData,
): PropertyViewData {
  const apiImages = Array.isArray(property.images)
    ? property.images
        .map(getImageUrl)
        .filter((image): image is string => Boolean(image))
    : [];

  const images =
    apiImages.length > 0
      ? apiImages
      : FALLBACK_GALLERY;

  return {
    id: property.id,
    name: property.property_title,
    location: [property.address, property.city]
      .filter(Boolean)
      .join(", "),
    country: [property.state, property.country]
      .filter(Boolean)
      .join(", "),
    price: formatMoney(property.price, property.currency),
    currency: property.currency,
    bedrooms: property.bedrooms != null ? String(property.bedrooms) : "Not specified",
    bathrooms: property.bathrooms != null ? String(property.bathrooms) : "Not specified",
    parkingSpaces: property.parking_spaces != null ? String(property.parking_spaces) : "Not specified",
    status: property.status || "Available",
    availabilityStatus:
      property.availability_status || "Not specified",
    propertyType: property.property_type || "Property",
    category: property.property_category || "Property",
    image: images[0] || FALLBACK_IMAGE,
    images,
    description:
      property.property_description ||
      "Property description is not available.",
    rating: Number(property.avg_rating ?? 0),
    viewCount: Number(property.view_count ?? 0),
    verified: Boolean(property.is_verified),
  };
}

const PropertyDetailsImmersiveView: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const propertyId = searchParams.get("id");

  const [propertyData, setPropertyData] =
    useState<PropertyDetailsData | null>(null);

  const [investment, setInvestment] =
    useState<InvestmentDetails | null>(null);

  const [saved, setSaved] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [showGallery, setShowGallery] = useState(false);
  const [loading, setLoading] = useState(true);
  const [favoriteLoading, setFavoriteLoading] =
    useState(false);
  const [error, setError] = useState("");
  const [favoriteError, setFavoriteError] =
    useState("");

  useEffect(() => {
    let mounted = true;

    const loadProperty = async () => {
      if (!propertyId) {
        setError("Property ID is missing.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const property =
          await fetchPropertyDetails(propertyId);

        if (!mounted) {
          return;
        }

        setPropertyData(property);

        const results = await Promise.allSettled([
          fetchPropertyFavorite(propertyId),
          fetchPropertyInvestmentDetails(propertyId),
        ]);

        if (!mounted) {
          return;
        }

        const favoriteResult = results[0];

        if (favoriteResult.status === "fulfilled") {
          setSaved(
            Boolean(favoriteResult.value.is_favorite),
          );
        }

        const investmentResult = results[1];

        if (investmentResult.status === "fulfilled") {
          setInvestment(investmentResult.value);
        }
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load this property.",
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadProperty();

    return () => {
      mounted = false;
    };
  }, [propertyId]);

  const property = useMemo(
    () =>
      propertyData
        ? toPropertyViewData(propertyData)
        : null,
    [propertyData],
  );

  const gallery = useMemo(() => {
    if (!property) {
      return FALLBACK_GALLERY;
    }

    return property.images.length > 0
      ? property.images
      : [property.image];
  }, [property]);

  useEffect(() => {
    setActiveImage(0);
  }, [gallery.length]);

  const handleFavorite = async () => {
    if (!propertyId || favoriteLoading) {
      return;
    }

    const nextValue = !saved;

    setFavoriteError("");
    setSaved(nextValue);
    setFavoriteLoading(true);

    try {
      await updatePropertyFavorite({
        property_id: propertyId,
        is_favorite: nextValue,
      });
    } catch (requestError) {
      setSaved(!nextValue);

      setFavoriteError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update favorites.",
      );
    } finally {
      setFavoriteLoading(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title:
            property?.name ||
            "DomyHeritage Property",
          text:
            property?.description ||
            "View this property on DomyHeritage.",
          url: shareUrl,
        });

        return;
      }

      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // User cancelled sharing.
    }
  };

  const handleInvest = () => {
    if (!propertyId) {
      return;
    }

    navigate(
      `/investment-opportunities-checkout?id=${encodeURIComponent(
        propertyId,
      )}`,
      {
        state: {
          property: propertyData,
          investment,
        },
      },
    );
  };

  const handleContact = () => {
    navigate(
      propertyId
        ? `/messages?propertyId=${encodeURIComponent(
            propertyId,
          )}`
        : "/messages",
      {
        state: {
          property: propertyData,
        },
      },
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="flex flex-col items-center">
          <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />
          <p className="text-sm font-semibold text-[#00366c]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
            <Icon>error</Icon>
          </div>

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Unable to load property
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {error ||
              "The requested property could not be found."}
          </p>

          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c]"
            >
              Go Back
            </button>

            <Link
              to="/dashboard"
              className="rounded-lg bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentImage =
    gallery[activeImage] || property.image;

  const investmentProgress = investment
    ? Math.min(
        100,
        Math.max(
          0,
          Number(investment.percentage_sold || 0),
        ),
      )
    : null;

  const sharePrice = investment
    ? formatMoney(
        investment.price_per_share,
        property.currency,
      )
    : null;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="border-b border-slate-200 px-7 py-7">
          <Link to="/" className="block">
            <span className="text-2xl font-bold tracking-tight text-[#00366c]">
              Domy
              <span className="text-[#b8860b]">
                Heritage
              </span>
            </span>

            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Property Intelligence
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
          >
            <Icon>dashboard</Icon>
            Dashboard
          </Link>

          <Link
            to="/explore-properties"
            className="flex items-center gap-3 rounded-lg bg-[#fff3c4] px-4 py-3 text-sm font-bold text-[#5c4300]"
          >
            <Icon>explore</Icon>
            Explore Properties
          </Link>

          <Link
            to="/property-marketplace-official"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
          >
            <Icon>storefront</Icon>
            Marketplace
          </Link>

          <Link
            to="/investment-opportunities"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
          >
            <Icon>account_balance</Icon>
            Investment Opportunities
          </Link>

          <Link
            to="/wallet"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
          >
            <Icon>account_balance_wallet</Icon>
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
          >
            <Icon>person</Icon>
            Profile
          </Link>
        </nav>

        <div className="border-t border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-[#00366c]">
              <Icon>person</Icon>
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                DomyHeritage
              </p>

              <p className="text-xs text-slate-500">
                Property Explorer
              </p>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] active:scale-95"
          aria-label="Go back"
        >
          <Icon>arrow_back</Icon>
        </button>

        <Link
          to="/"
          className="text-xl font-bold tracking-tight text-[#00366c]"
        >
          Domy
          <span className="text-[#b8860b]">
            Heritage
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void handleFavorite()}
          disabled={favoriteLoading}
          className={`flex h-10 w-10 items-center justify-center rounded-full ${
            saved
              ? "text-red-500"
              : "text-slate-600"
          } disabled:opacity-50`}
          aria-label="Save property"
        >
          <Icon>
            {saved
              ? "favorite"
              : "favorite_border"}
          </Icon>
        </button>
      </header>

      <main className="md:ml-64">
        <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          <div className="mb-5 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="hidden items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#00366c] md:flex"
            >
              <Icon className="text-lg">
                arrow_back
              </Icon>
              Back to properties
            </button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleFavorite()}
                disabled={favoriteLoading}
                className={`hidden items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold shadow-sm transition sm:flex ${
                  saved
                    ? "border-red-200 text-red-500"
                    : "border-slate-200 text-slate-700 hover:border-[#00366c]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <Icon>
                  {saved
                    ? "favorite"
                    : "favorite_border"}
                </Icon>

                {favoriteLoading
                  ? "Saving..."
                  : saved
                    ? "Saved"
                    : "Save Property"}
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c]"
              >
                <Icon>share</Icon>

                <span className="hidden sm:inline">
                  Share
                </span>
              </button>
            </div>
          </div>

          {favoriteError && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {favoriteError}
            </div>
          )}

          <section className="relative overflow-hidden rounded-2xl bg-slate-900 shadow-xl">
            <div className="relative h-[480px] sm:h-[560px] lg:h-[650px]">
              <img
                src={currentImage}
                alt={property.name}
                className="h-full w-full object-cover transition-all duration-500"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/10" />

              <div className="absolute left-4 top-4 flex flex-wrap gap-2 sm:left-6 sm:top-6">
                <span className="rounded-full border border-white/30 bg-[#00366c]/90 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                  {property.category}
                </span>

                {property.verified && (
                  <span className="flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-700/90 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                    <Icon className="text-sm">
                      verified
                    </Icon>
                    Verified
                  </span>
                )}

                <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                  {property.status}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowGallery(true)}
                className="absolute bottom-5 right-5 flex items-center gap-2 rounded-lg bg-white/90 px-4 py-2.5 text-sm font-bold text-[#00366c] shadow-lg backdrop-blur transition hover:bg-white"
              >
                <Icon>photo_library</Icon>
                View Gallery
              </button>

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImage(
                        (activeImage -
                          1 +
                          gallery.length) %
                          gallery.length,
                      )
                    }
                    className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/60"
                    aria-label="Previous image"
                  >
                    <Icon>chevron_left</Icon>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveImage(
                        (activeImage + 1) %
                          gallery.length,
                      )
                    }
                    className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/60"
                    aria-label="Next image"
                  >
                    <Icon>chevron_right</Icon>
                  </button>
                </>
              )}

              <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8 lg:p-10">
                <div className="max-w-3xl">
                  <p className="mb-2 flex items-center gap-2 text-sm font-medium text-white/85">
                    <Icon className="text-base">
                      location_on
                    </Icon>

                    {property.location}

                    {property.country
                      ? `, ${property.country}`
                      : ""}
                  </p>

                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    {property.name}
                  </h1>

                  <p className="mt-4 max-w-2xl text-sm leading-6 text-white/85 sm:text-base">
                    {property.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-white/10 bg-[#0b1726] text-white sm:grid-cols-4 sm:divide-y-0">
              <div className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Asking Price
                </p>

                <p className="mt-1 text-xl font-bold">
                  {property.price}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Availability
                </p>

                <p className="mt-1 text-xl font-bold text-[#f6be39]">
                  {property.availabilityStatus}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Bedrooms
                </p>

                <p className="mt-1 text-xl font-bold">
                  {property.bedrooms}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Bathrooms
                </p>

                <p className="mt-1 text-xl font-bold">
                  {property.bathrooms}
                </p>
              </div>
            </div>
          </section>

          <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                    <Icon>home_work</Icon>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-[#191c1e]">
                      Property Overview
                    </h2>

                    <p className="text-sm text-slate-500">
                      Everything you need to know before you decide.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    ["Bedrooms", property.bedrooms, "bed"],
                    ["Bathrooms", property.bathrooms, "bathtub"],
                    [
                      "Parking",
                      property.parkingSpaces,
                      "directions_car",
                    ],
                    [
                      "Property Type",
                      property.propertyType,
                      "apartment",
                    ],
                  ].map(([label, value, icon]) => (
                    <div
                      key={label}
                      className="rounded-lg bg-[#f2f4f7] p-4"
                    >
                      <Icon className="mb-2 text-[#00366c]">
                        {icon}
                      </Icon>

                      <p className="text-xs font-medium text-slate-500">
                        {label}
                      </p>

                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 border-t border-slate-200 pt-6">
                  <h3 className="mb-3 font-bold">
                    About this property
                  </h3>

                  <p className="text-sm leading-7 text-slate-600">
                    {property.description}
                  </p>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                    <Icon>info</Icon>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold">
                      Property Information
                    </h2>

                    <p className="text-sm text-slate-500">
                      Information supplied by the property record.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Property Category
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      {property.category}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Availability
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      {property.availabilityStatus}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Rating
                    </p>

                    <p className="mt-1 flex items-center gap-1 font-bold text-slate-900">
                      <Icon className="text-[#d4a017]">
                        star
                      </Icon>

                      {property.rating > 0
                        ? property.rating.toFixed(1)
                        : "No rating"}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f4f7] p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Views
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      {property.viewCount.toLocaleString()}
                    </p>
                  </div>
                </div>

                {(propertyData?.interior_features?.length ?? 0) > 0 && (
                  <div className="mt-6 border-t border-slate-200 pt-6">
                    <h3 className="mb-3 font-bold">
                      Interior Features
                    </h3>

                    <div className="flex flex-wrap gap-2">
                      {propertyData?.interior_features?.map(
                        (feature) => (
                          <span
                            key={feature}
                            className="rounded-full bg-[#f2f4f7] px-3 py-2 text-xs font-semibold text-slate-700"
                          >
                            {feature}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </section>

              <section className="relative overflow-hidden rounded-xl border border-[#c2c6d2] bg-white p-6 shadow-sm sm:p-7">
                <div className="pointer-events-none absolute -right-8 -top-8 opacity-[0.06]">
                  <Icon className="text-[150px] text-[#00366c]">
                    memory
                  </Icon>
                </div>

                <div className="relative">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                      <Icon>auto_awesome</Icon>
                    </div>

                    <div>
                      <h2 className="text-xl font-bold text-[#00366c]">
                        Heritage AI™ Insights
                      </h2>

                      <p className="text-xs font-medium text-slate-500">
                        Property data analysis
                      </p>
                    </div>
                  </div>

                  <p className="max-w-3xl text-sm leading-7 text-slate-600">
                    This section displays investment information
                    returned by the property investment API. Metrics
                    that are not supplied by the backend are not
                    estimated on the frontend.
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <Icon className="mb-2 text-[#00366c]">
                        pie_chart
                      </Icon>

                      <span className="block text-[11px] font-medium text-slate-500">
                        Percentage Sold
                      </span>

                      <span className="mt-1 block text-lg font-bold text-[#00366c]">
                        {investment
                          ? `${investment.percentage_sold}%`
                          : "Unavailable"}
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <Icon className="mb-2 text-[#00366c]">
                        groups
                      </Icon>

                      <span className="block text-[11px] font-medium text-slate-500">
                        Investors
                      </span>

                      <span className="mt-1 block text-lg font-bold text-[#00366c]">
                        {investment
                          ? investment.total_investors
                          : "Unavailable"}
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <Icon className="mb-2 text-[#00366c]">
                        pie_chart_outline
                      </Icon>

                      <span className="block text-[11px] font-medium text-slate-500">
                        Available Shares
                      </span>

                      <span className="mt-1 block text-lg font-bold text-[#00366c]">
                        {investment
                          ? investment.available_shares
                          : "Unavailable"}
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <Icon className="mb-2 text-[#00366c]">
                        payments
                      </Icon>

                      <span className="block text-[11px] font-medium text-slate-500">
                        Price / Share
                      </span>

                      <span className="mt-1 block text-lg font-bold text-[#00366c]">
                        {sharePrice || "Unavailable"}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="grid md:grid-cols-5">
                  <div className="relative flex min-h-[230px] items-center justify-center overflow-hidden bg-[#172536] md:col-span-2">
                    <img
                      src={gallery[1] || currentImage}
                      alt="Virtual walkthrough preview"
                      className="absolute inset-0 h-full w-full object-cover opacity-50"
                    />

                    <div className="absolute inset-0 bg-[#00366c]/55" />

                    <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/40 bg-white/15 text-white backdrop-blur">
                      <Icon className="text-4xl">
                        360
                      </Icon>
                    </div>
                  </div>

                  <div className="flex flex-col justify-center p-6 md:col-span-3 md:p-8">
                    <span className="mb-2 text-xs font-bold uppercase tracking-[0.15em] text-[#795900]">
                      Immersive Experience
                    </span>

                    <h2 className="text-xl font-bold">
                      Virtual Walkthrough
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Explore the property's available images and
                      continue to the immersive viewer.
                    </p>

                    <Link
                      to={
                        propertyId
                          ? `/home-tour-3d?id=${encodeURIComponent(
                              propertyId,
                            )}`
                          : "/home-tour-3d"
                      }
                      className="mt-5 flex w-fit items-center gap-2 rounded-lg border-2 border-[#00366c] px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
                    >
                      Launch 3D Viewer
                      <Icon className="text-base">
                        open_in_new
                      </Icon>
                    </Link>
                  </div>
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold">
                  Investment Snapshot
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Investment data returned by the backend
                </p>

                <div className="mt-5 divide-y divide-slate-200">
                  <div className="flex items-center justify-between py-4">
                    <span className="text-sm text-slate-500">
                      Asset Value
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {property.price}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-4">
                    <span className="text-sm text-slate-500">
                      Total Shares
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {investment
                        ? investment.total_shares
                        : "Unavailable"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-4">
                    <span className="text-sm text-slate-500">
                      Purchased Shares
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {investment
                        ? investment.purchased_shares
                        : "Unavailable"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-4">
                    <span className="text-sm text-slate-500">
                      Available Shares
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {investment
                        ? investment.available_shares
                        : "Unavailable"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-4">
                    <span className="text-sm text-slate-500">
                      Investors
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {investment
                        ? investment.total_investors
                        : "Unavailable"}
                    </span>
                  </div>
                </div>

                {investment &&
                  investmentProgress !== null && (
                    <div className="mt-5 rounded-lg border border-slate-200 bg-[#f2f4f7] p-4">
                      <div className="mb-2 flex justify-between text-xs">
                        <span className="font-bold text-[#00366c]">
                          {investmentProgress}% Sold
                        </span>

                        <span className="text-slate-500">
                          {investment.available_shares} shares available
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-[#00366c]"
                          style={{
                            width: `${investmentProgress}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                <button
                  type="button"
                  onClick={handleInvest}
                  disabled={!propertyId}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Icon>trending_up</Icon>
                  Invest in Property
                </button>
              </section>

              <section className="rounded-xl bg-[#0b1726] p-6 text-white shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10">
                  <Icon>support_agent</Icon>
                </div>

                <h2 className="mt-5 text-lg font-bold">
                  Need more information?
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Connect with a DomyHeritage property specialist
                  for additional documents, viewing arrangements or
                  investment guidance.
                </p>

                <button
                  type="button"
                  onClick={handleContact}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-100"
                >
                  Contact Specialist
                  <Icon className="text-base">
                    arrow_forward
                  </Icon>
                </button>
              </section>
            </aside>
          </div>
        </div>
      </main>

      {showGallery && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
          <button
            type="button"
            onClick={() => setShowGallery(false)}
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
            aria-label="Close gallery"
          >
            <Icon>close</Icon>
          </button>

          <div className="w-full max-w-6xl">
            <img
              src={currentImage}
              alt={property.name}
              className="mx-auto max-h-[75vh] w-full rounded-xl object-contain"
            />

            <div className="mt-4 flex justify-center gap-3 overflow-x-auto">
              {gallery.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  onClick={() => setActiveImage(index)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                    activeImage === index
                      ? "border-[#f6be39]"
                      : "border-white/20"
                  }`}
                  aria-label={`View gallery image ${
                    index + 1
                  }`}
                >
                  <img
                    src={image}
                    alt={`Gallery ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyDetailsImmersiveView;
