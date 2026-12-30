import {
  BadgeCheck,
  Bath,
  BedDouble,
  Heart,
  MapPin,
  Star,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { MarketplaceProperty } from "../types";

interface PropertyMarketplaceCardProps {
  property: MarketplaceProperty;
  isFavorite: boolean;
  favoriteLoading: boolean;
  onFavorite: (
    propertyId: string | number,
    currentState: boolean,
  ) => void;
}

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80";

const PropertyMarketplaceCard = ({
  property,
  isFavorite,
  favoriteLoading,
  onFavorite,
}: PropertyMarketplaceCardProps) => {
  const navigate = useNavigate();

  const propertyId = property.id;

  const primaryImage =
    property.images?.find((image) => image.is_primary)?.image_url ||
    property.images?.find((image) => image.is_primary)?.url ||
    property.images?.find((image) => image.is_primary)?.image ||
    property.images?.find((image) => image.image_url)?.image_url ||
    property.images?.find((image) => image.url)?.url ||
    property.images?.find((image) => image.image)?.image ||
    FALLBACK_IMAGE;

  const location = [property.city, property.state]
    .filter(Boolean)
    .join(", ");

  const price = formatPrice(property.price, property.currency);

  const type = property.property_type || "Property";

  const category =
    property.property_category?.toLowerCase() || "";

  const isInvestable = category === "invest";

  const rating =
    property.avg_rating !== null &&
    property.avg_rating !== undefined &&
    property.avg_rating !== ""
      ? Number(property.avg_rating)
      : null;

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/property-details/${propertyId}`)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            navigate(`/property-details/${propertyId}`);
          }
        }}
        className="relative aspect-[16/10] cursor-pointer overflow-hidden bg-slate-100"
      >
        <img
          src={primaryImage}
          alt={property.property_title || "Property"}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          onError={(event) => {
            event.currentTarget.src = FALLBACK_IMAGE;
          }}
        />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="flex flex-wrap gap-2">
            {property.is_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#00366c] shadow-sm backdrop-blur">
                <BadgeCheck size={13} />
                Verified
              </span>
            )}

            {isInvestable && (
              <span className="rounded-full bg-[#d4a017] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
                InvestmentOpportunities
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={favoriteLoading}
            onClick={(event) => {
              event.stopPropagation();
              onFavorite(propertyId, isFavorite);
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm backdrop-blur transition ${
              isFavorite
                ? "text-red-500"
                : "text-slate-600 hover:text-red-500"
            } ${favoriteLoading ? "cursor-wait opacity-60" : ""}`}
            aria-label={
              isFavorite
                ? "Remove from favorites"
                : "Add to favorites"
            }
          >
            <Heart
              size={18}
              fill={isFavorite ? "currentColor" : "none"}
            />
          </button>
        </div>

        {property.availability_status && (
          <span className="absolute bottom-3 left-3 rounded-full bg-slate-950/70 px-2.5 py-1 text-[10px] font-semibold capitalize text-white backdrop-blur">
            {property.availability_status}
          </span>
        )}
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => navigate(`/property-details/${propertyId}`)}
          className="block w-full text-left"
        >
          <h3 className="line-clamp-1 text-base font-bold text-slate-900 transition group-hover:text-[#00366c]">
            {property.property_title || "Untitled Property"}
          </h3>

          {location && (
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <MapPin size={13} />
              <span className="line-clamp-1">{location}</span>
            </p>
          )}
        </button>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Asking Price
            </p>
            <p className="mt-0.5 text-lg font-bold text-[#00366c]">
              {price}
            </p>
          </div>

          {rating !== null && !Number.isNaN(rating) && (
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
              <Star
                size={14}
                className="fill-[#d4a017] text-[#d4a017]"
              />
              {rating.toFixed(1)}
            </span>
          )}
        </div>

        <div className="mt-4 flex min-h-8 items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          {property.bedrooms !== null &&
            property.bedrooms !== undefined && (
              <span className="flex items-center gap-1">
                <BedDouble size={15} />
                {property.bedrooms} Beds
              </span>
            )}

          {property.bathrooms !== null &&
            property.bathrooms !== undefined && (
              <span className="flex items-center gap-1">
                <Bath size={15} />
                {property.bathrooms} Baths
              </span>
            )}

          <span className="ml-auto truncate capitalize">
            {type}
          </span>
        </div>

        {isInvestable && (
          <button
            type="button"
            onClick={() =>
              navigate(`/investment-opportunities-checkout?propertyId=${propertyId}`)
            }
            className="mt-4 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
          >
            Invest Now
          </button>
        )}
      </div>
    </article>
  );
};

const formatPrice = (
  value: number | string | null | undefined,
  currency?: string | null,
) => {
  if (value === null || value === undefined || value === "") {
    return "Price on request";
  }

  const numericValue =
    typeof value === "number" ? value : Number(value);

  if (Number.isNaN(numericValue)) {
    return `${currency || ""} ${String(value)}`.trim();
  }

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(numericValue);
  } catch {
    return `${currency || ""} ${numericValue.toLocaleString()}`.trim();
  }
};

export default PropertyMarketplaceCard;
