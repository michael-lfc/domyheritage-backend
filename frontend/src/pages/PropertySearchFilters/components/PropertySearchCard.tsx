import { Heart, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { Property } from "../data/properties";

interface PropertySearchCardProps {
  property: Property;
  view: "grid" | "list";
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

const getCurrency = (currency?: string) => {
  const value = String(currency || "NGN").toUpperCase();

  const supportedCurrencies = [
    "NGN",
    "USD",
    "GBP",
    "EUR",
    "CAD",
    "AUD",
    "GHS",
    "ZAR",
    "KES",
  ];

  return supportedCurrencies.includes(value) ? value : "NGN";
};

const formatPrice = (
  price: number | string,
  currency?: string,
) => {
  const numericPrice =
    typeof price === "number"
      ? price
      : Number.parseFloat(String(price).replace(/,/g, ""));

  if (!Number.isFinite(numericPrice)) {
    return "Price unavailable";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: getCurrency(currency),
    maximumFractionDigits: 0,
  }).format(numericPrice);
};

export default function PropertySearchCard({
  property,
  view,
  isFavorite,
  onToggleFavorite,
}: PropertySearchCardProps) {
  /*
   * IMPORTANT:
   * This is the real backend property UUID.
   * Never use the array index, property name, or generated ID
   * for property-detail navigation.
   */
  const propertyId = String(property.id || "").trim();

  const propertyDetailsPath = propertyId
    ? `/property-details/${encodeURIComponent(propertyId)}`
    : "/property-details";

  const propertyCurrency =
    (property as Property & {
      currency?: string;
    }).currency || "NGN";

  const formattedPrice = formatPrice(
    property.price,
    propertyCurrency,
  );

  if (view === "list") {
    return (
      <article className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex flex-col sm:flex-row">
          <div className="relative h-60 sm:h-auto sm:w-2/5">
            <Link
              to={propertyDetailsPath}
              aria-label={`View details for ${property.name}`}
              className="block h-full overflow-hidden"
            >
              {property.image ? (
                <img
                  src={property.image}
                  alt={property.name}
                  className="h-full min-h-60 w-full object-cover transition duration-500 group-hover:scale-105"
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="flex h-full min-h-60 items-center justify-center bg-gray-100 text-sm text-gray-400">
                  No image available
                </div>
              )}
            </Link>

            <PropertyBadges property={property} />

            <FavoriteButton
              isFavorite={isFavorite}
              onToggle={onToggleFavorite}
            />
          </div>

          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Link
                  to={propertyDetailsPath}
                  className="block min-w-0"
                  aria-label={`View details for ${property.name}`}
                >
                  <h3 className="truncate text-lg font-bold text-gray-900 transition hover:text-[#0b4d91]">
                    {property.name}
                  </h3>
                </Link>

                <div className="mt-2 flex items-center gap-1.5 text-sm text-gray-500">
                  <MapPin size={15} className="shrink-0" />
                  <span className="truncate">
                    {property.location}
                  </span>
                </div>
              </div>

              <div className="shrink-0 text-right">
                {property.listingPurpose === "sale" && (
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                    Asking price
                  </p>
                )}
                <span className="whitespace-nowrap text-lg font-bold text-[#00366c]">
                  {formattedPrice}
                </span>
              </div>
            </div>

            <PropertyStats property={property} />

            <Link
              to={propertyDetailsPath}
              className="mt-auto inline-flex items-center justify-center rounded-xl border border-[#00366c] py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
            >
              View Details
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-56 overflow-hidden">
        <Link
          to={propertyDetailsPath}
          aria-label={`View details for ${property.name}`}
          className="block h-full"
        >
          {property.image ? (
            <img
              src={property.image}
              alt={property.name}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gray-100 text-sm text-gray-400">
              No image available
            </div>
          )}
        </Link>

        <PropertyBadges property={property} />

        <FavoriteButton
          isFavorite={isFavorite}
          onToggle={onToggleFavorite}
        />
      </div>

      <div className="p-4">
        <div className="mb-2 flex items-start justify-between gap-3">
          <Link
            to={propertyDetailsPath}
            className="min-w-0"
            aria-label={`View details for ${property.name}`}
          >
            <h3 className="min-w-0 truncate text-base font-bold text-gray-900 transition hover:text-[#0b4d91]">
              {property.name}
            </h3>
          </Link>

          <div className="shrink-0 text-right">
            {property.listingPurpose === "sale" && (
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                Asking price
              </p>
            )}
            <span className="whitespace-nowrap text-sm font-bold text-[#00366c]">
              {formattedPrice}
            </span>
          </div>
        </div>

        <div className="mb-4 flex items-center gap-1.5 text-sm text-gray-500">
          <MapPin size={15} className="shrink-0" />
          <span className="truncate">{property.location}</span>
        </div>

        <PropertyStats property={property} />

        <Link
          to={propertyDetailsPath}
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-[#00366c] py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
        >
          View Details
        </Link>
      </div>
    </article>
  );
}

function PropertyBadges({
  property,
}: {
  property: Property;
}) {
  return (
    <div className="absolute left-3 top-3 flex flex-wrap gap-2">
      <span className="rounded-full bg-[#00366c] px-3 py-1 text-[11px] font-bold text-white">
        {property.grade}
      </span>

      {property.listingPurpose === "sale" && (
        <span className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
          For Sale
        </span>
      )}

      {property.source === "nearby" && (
        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#00366c] shadow-sm">
          Nearby Listing
        </span>
      )}

      {property.highYield && property.listingPurpose !== "sale" && (
        <span className="rounded-full bg-[#f4c95d] px-3 py-1 text-[11px] font-bold text-[#4a3600]">
          High Yield
        </span>
      )}
    </div>
  );
}

function FavoriteButton({
  isFavorite,
  onToggle,
}: {
  isFavorite: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={
        isFavorite
          ? "Remove from wishlist"
          : "Add to wishlist"
      }
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md transition ${
        isFavorite
          ? "bg-white text-[#00366c]"
          : "bg-black/20 text-white hover:bg-white hover:text-[#00366c]"
      }`}
    >
      <Heart
        size={18}
        fill={isFavorite ? "currentColor" : "none"}
      />
    </button>
  );
}

function PropertyStats({
  property,
}: {
  property: Property;
}) {
  return (
    <div className="grid grid-cols-3 border-y border-gray-100 py-3">
      <div className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
          {property.listingPurpose === "sale" ? "Listing" : "Yield"}
        </p>
        <p className="mt-1 text-xs font-bold text-[#00366c]">
          {property.listingPurpose === "sale"
            ? "For Sale"
            : `${property.yield}%`}
        </p>
      </div>

      <div className="border-x border-gray-100 text-center">
        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
          Type
        </p>
        <p className="mt-1 text-xs font-bold text-[#00366c]">
          {property.type}
        </p>
      </div>

      <div className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
          Size
        </p>
        <p className="mt-1 text-xs font-bold text-[#00366c]">
          {property.size}
        </p>
      </div>
    </div>
  );
}
