import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Hero from "./components/Hero";
import SearchSection from "./components/SearchSection";
import TrendingStays from "./components/TrendingStays";
import PopularDestinations from "./components/PopularDestinations";
import RecommendedSection from "./components/RecommendedSection";

import { trendingStays } from "./data/stays";
import { popularDestinations } from "./data/destinations";

import api from "../../services/api";

interface PropertyImage {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
}

interface PropertyUser {
  id?: string;
  first_name?: string;
  last_name?: string;
}

interface Property {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string | number;
  currency: string;
  address?: string;
  city: string;
  state: string;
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
  user?: PropertyUser;
  created_at?: string;
}

interface PropertyMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface PropertyListData {
  data?: Property[];
  meta?: PropertyMeta;
}

interface PropertyListResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: PropertyListData;
  };
}

const BookStay = () => {
  const navigate = useNavigate();

  const [destination, setDestination] = useState("");
  const [guests, setGuests] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");

  const [properties, setProperties] = useState<Property[]>([]);
  const [loadingProperties, setLoadingProperties] = useState(false);
  const [propertyError, setPropertyError] = useState("");

  /*
   * Fetch approved shortlet properties from the backend.
   *
   * Endpoint:
   * GET /api/v1/property/fetch-approve-property
   *
   * The api service already adds:
   * - API base URL
   * - Authorization header
   * - Accept header
   * - Content-Type for JSON
   *
   * src/services/api.ts is intentionally not modified.
   */
  useEffect(() => {
    let cancelled = false;

    const fetchShortletProperties = async () => {
      setLoadingProperties(true);
      setPropertyError("");

      try {
        const response = await api<PropertyListResponse>(
          "/property/fetch-approve-property?page=1&limit=20&order=desc&category=shortlet&sort=newest",
        );

        if (cancelled) {
          return;
        }

        const nestedData = response?.data?.data?.data;

        setProperties(Array.isArray(nestedData) ? nestedData : []);
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error("Failed to fetch shortlet properties:", error);

        setPropertyError(
          error instanceof Error
            ? error.message
            : "Unable to load available stays.",
        );

        setProperties([]);
      } finally {
        if (!cancelled) {
          setLoadingProperties(false);
        }
      }
    };

    fetchShortletProperties();

    return () => {
      cancelled = true;
    };
  }, []);

  /*
   * Filter the backend properties using the destination entered by
   * the user. We also keep the existing local demo stays as a fallback
   * so the existing UI does not become empty when the API has no data.
   */
  const filteredProperties = useMemo(() => {
    const query = destination.trim().toLowerCase();

    if (!query) {
      return properties;
    }

    return properties.filter((property) =>
      [
        property.property_title,
        property.property_type,
        property.property_category,
        property.address,
        property.city,
        property.state,
        property.country,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [destination, properties]);

  /*
   * Existing local data remains available as a fallback.
   */
  const filteredDemoStays = useMemo(() => {
    const query = destination.trim().toLowerCase();

    if (!query) {
      return trendingStays;
    }

    return trendingStays.filter((stay) =>
      `${stay.name} ${stay.location}`.toLowerCase().includes(query),
    );
  }, [destination]);

  const formatPrice = (property: Property) => {
    const numericPrice = Number(property.price);

    if (!Number.isFinite(numericPrice)) {
      return `${property.currency || ""} ${property.price}`;
    }

    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: property.currency || "NGN",
        maximumFractionDigits: 0,
      }).format(numericPrice);
    } catch {
      return `${property.currency || "NGN"} ${numericPrice.toLocaleString()}`;
    }
  };

  const getPrimaryImage = (property: Property) => {
    const primaryImage = property.images?.find(
      (image) => image.is_primary && image.image_url,
    );

    return (
      primaryImage?.image_url ||
      property.images?.find((image) => image.image_url)?.image_url ||
      ""
    );
  };

  const handlePropertyClick = (propertyId: string) => {
    navigate(`/properties/${propertyId}`);
  };

  /*
   * These handlers intentionally do not create a booking yet.
   *
   * The booking endpoint requires:
   * POST /api/v1/booking/create
   *
   * with:
   * {
   *   property_id,
   *   check_in,
   *   check_out,
   *   guests,
   *   notes
   * }
   *
   * Actual booking should happen from the property/stay details flow
   * after a property has been selected.
   */
  const searchSummary = useMemo(() => {
    const parts: string[] = [];

    if (destination.trim()) {
      parts.push(destination.trim());
    }

    if (checkIn && checkOut) {
      parts.push(`${checkIn} → ${checkOut}`);
    }

    if (guests) {
      parts.push(`${guests} guest${guests === "1" ? "" : "s"}`);
    }

    return parts.join(" • ");
  }, [destination, checkIn, checkOut, guests]);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-50 flex w-full items-center justify-between border-b border-[#c2c6d2] bg-white/85 px-5 py-2 backdrop-blur-md md:px-12">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-[#00366c] md:text-2xl"
          >
            DomyHeritage
          </Link>
        </div>

        <nav className="hidden items-center gap-6 md:flex">
          <Link
            to="/dashboard"
            className="font-semibold text-[#00366c] transition-colors hover:text-[#0b4d91]"
          >
            Home
          </Link>

          <Link
            to="/book-stay"
            className="font-semibold text-[#00366c]"
          >
            Stays
          </Link>

          <Link
            to="/explore-properties"
            className="text-[#424751] transition-colors hover:text-[#00366c]"
          >
            Experiences
          </Link>

          <Link
            to="/diaspora-services-concierge"
            className="text-[#424751] transition-colors hover:text-[#00366c]"
          >
            Concierge
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] transition-colors hover:bg-[#e6e8eb]"
          >
            <span className="material-symbols-outlined">
              notifications
            </span>
          </Link>

          <Link
            to="/profile"
            aria-label="Profile"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#e6e8eb] text-[#00366c]"
          >
            <span className="material-symbols-outlined">person</span>
          </Link>
        </div>
      </header>

      <main className="pb-24 md:pb-12">
        <Hero />

        <SearchSection
          destination={destination}
          guests={guests}
          checkIn={checkIn}
          checkOut={checkOut}
          onDestinationChange={setDestination}
          onGuestsChange={setGuests}
          onCheckInChange={setCheckIn}
          onCheckOutChange={setCheckOut}
        />

        {searchSummary && (
          <section className="px-5 pt-6 md:px-12">
            <div className="mx-auto max-w-[1280px] rounded-2xl border border-[#d9dde5] bg-white px-5 py-4">
              <p className="text-sm text-[#5c6270]">
                Searching stays
              </p>

              <p className="mt-1 font-semibold text-[#00366c]">
                {searchSummary}
              </p>
            </div>
          </section>
        )}

        <section className="px-5 pt-10 md:px-12">
          <div className="mx-auto max-w-[1280px]">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#735c00]">
                  LIVE FROM DOMYHERITAGE
                </p>

                <h2 className="mt-1 text-2xl font-bold text-[#191c1e] md:text-3xl">
                  Available Stays
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c6270]">
                  Discover approved shortlet properties available through
                  DomyHeritage.
                </p>
              </div>

              {!loadingProperties && properties.length > 0 && (
                <span className="hidden rounded-full bg-[#eaf1fb] px-4 py-2 text-xs font-semibold text-[#00366c] md:inline-flex">
                  {filteredProperties.length}{" "}
                  {filteredProperties.length === 1 ? "stay" : "stays"}
                </span>
              )}
            </div>

            {loadingProperties && (
              <div className="rounded-2xl border border-[#d9dde5] bg-white p-8 text-center">
                <span className="material-symbols-outlined animate-spin text-3xl text-[#00366c]">
                  progress_activity
                </span>

                <p className="mt-3 text-sm font-medium text-[#5c6270]">
                  Loading available stays...
                </p>
              </div>
            )}

            {!loadingProperties && propertyError && (
              <div className="rounded-2xl border border-[#ead5d5] bg-white p-6">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#a33a3a]">
                    error
                  </span>

                  <div>
                    <h3 className="font-semibold text-[#191c1e]">
                      Unable to load live stays
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-[#5c6270]">
                      {propertyError}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {!loadingProperties &&
              !propertyError &&
              properties.length > 0 &&
              filteredProperties.length === 0 && (
                <div className="rounded-2xl border border-[#d9dde5] bg-white p-8 text-center">
                  <span className="material-symbols-outlined text-4xl text-[#00366c]">
                    search_off
                  </span>

                  <h3 className="mt-3 text-lg font-bold">
                    No stays found
                  </h3>

                  <p className="mt-2 text-sm text-[#5c6270]">
                    Try another destination, city or state.
                  </p>
                </div>
              )}

            {!loadingProperties &&
              !propertyError &&
              filteredProperties.length > 0 && (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProperties.map((property) => {
                    const image = getPrimaryImage(property);

                    return (
                      <article
                        key={property.id}
                        className="overflow-hidden rounded-2xl border border-[#d9dde5] bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg"
                      >
                        <button
                          type="button"
                          onClick={() => handlePropertyClick(property.id)}
                          className="block w-full text-left"
                        >
                          <div className="relative h-56 overflow-hidden bg-[#e9edf3]">
                            {image ? (
                              <img
                                src={image}
                                alt={property.property_title}
                                className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center">
                                <span className="material-symbols-outlined text-5xl text-[#8a909b]">
                                  hotel
                                </span>
                              </div>
                            )}

                            {property.is_verified && (
                              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#176b43] shadow-sm">
                                <span className="material-symbols-outlined text-sm">
                                  verified
                                </span>
                                Verified
                              </span>
                            )}

                            <span className="absolute right-3 top-3 rounded-full bg-[#00366c] px-3 py-1 text-xs font-semibold capitalize text-white">
                              {property.availability_status ||
                                "available"}
                            </span>
                          </div>

                          <div className="p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="truncate text-lg font-bold text-[#191c1e]">
                                  {property.property_title}
                                </h3>

                                <p className="mt-1 text-sm text-[#5c6270]">
                                  {property.city}, {property.state}
                                </p>
                              </div>

                              {typeof property.avg_rating === "number" && (
                                <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#735c00]">
                                  <span className="material-symbols-outlined text-base">
                                    star
                                  </span>
                                  {property.avg_rating.toFixed(1)}
                                </span>
                              )}
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#5c6270]">
                              <span className="rounded-full bg-[#f1f3f6] px-3 py-1">
                                {property.property_type}
                              </span>

                              {typeof property.bedrooms === "number" && (
                                <span className="rounded-full bg-[#f1f3f6] px-3 py-1">
                                  {property.bedrooms}{" "}
                                  {property.bedrooms === 1
                                    ? "bed"
                                    : "beds"}
                                </span>
                              )}

                              {typeof property.bathrooms === "number" && (
                                <span className="rounded-full bg-[#f1f3f6] px-3 py-1">
                                  {property.bathrooms}{" "}
                                  {property.bathrooms === 1
                                    ? "bath"
                                    : "baths"}
                                </span>
                              )}
                            </div>

                            <div className="mt-5 flex items-center justify-between border-t border-[#eceef2] pt-4">
                              <div>
                                <span className="text-xs text-[#727783]">
                                  Price
                                </span>

                                <p className="text-lg font-bold text-[#00366c]">
                                  {formatPrice(property)}
                                </p>
                              </div>

                              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#00366c]">
                                View stay
                                <span className="material-symbols-outlined text-lg">
                                  arrow_forward
                                </span>
                              </span>
                            </div>
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

            {!loadingProperties &&
              !propertyError &&
              properties.length === 0 && (
                <div className="mb-4">
                  <TrendingStays stays={filteredDemoStays} />
                </div>
              )}
          </div>
        </section>

        <PopularDestinations destinations={popularDestinations} />

        <RecommendedSection />

        <section className="px-5 pb-8 pt-16 md:px-12">
          <div className="mx-auto max-w-[1280px] rounded-3xl bg-[#00366c] px-6 py-10 text-center md:px-12">
            <span className="material-symbols-outlined mb-3 text-4xl text-[#ffc641]">
              concierge
            </span>

            <h2 className="text-2xl font-bold text-white md:text-3xl">
              Need help finding the perfect stay?
            </h2>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#d5e3ff] md:text-base">
              Our concierge team can help you discover a stay that fits your
              destination, dates, group size and travel preferences.
            </p>

            <Link
              to="/diaspora-services-concierge"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#ffc641] px-6 py-3 font-semibold text-[#261a00] transition-colors hover:bg-[#f6be39]"
            >
              Contact Concierge
              <span className="material-symbols-outlined text-lg">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      
    </div>
  );
};

export default BookStay;
