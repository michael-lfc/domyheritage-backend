import {
  ArrowUpRight,
  BadgeCheck,
  Bath,
  BedDouble,
  MapPin,
  Ruler,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Property } from "./types";

interface ExplorePropertyListingsProps {
  properties: Property[];
}

function formatPrice(property: Property): string {
  const rawPrice = String(property.price ?? "").trim();
  return rawPrice || "Price on request";
}

function PropertyListingCard({ property }: { property: Property }) {
  const image = property.image?.trim();
  const location =
    property.location?.trim() ||
    [property.city, property.state].filter(Boolean).join(", ") ||
    "Location unavailable";

  const propertyId = String(property.id ?? "").trim();
  const detailsPath = propertyId
    ? `/property-details/${encodeURIComponent(propertyId)}`
    : "/property-details";

  return (
    <article className="group min-w-0 overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-[0_3px_14px_rgba(15,23,42,0.045)] transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_14px_35px_rgba(15,23,42,0.11)]">
      <Link
        to={detailsPath}
        aria-label={`View details for ${property.title || "this property"}`}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0b4d91]"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
          {image ? (
            <img
              src={image}
              alt={property.title || "Property listing"}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.045]"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300">
              <div className="text-center text-slate-500">
                <MapPin className="mx-auto mb-2 h-8 w-8" />
                <span className="text-xs font-medium">
                  Property image unavailable
                </span>
              </div>
            </div>
          )}

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
            {property.verified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffc641] px-3 py-1.5 text-[11px] font-bold text-[#17324d] shadow-sm">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : (
              <span />
            )}

            <span className="rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-[11px] font-semibold capitalize text-slate-700 shadow-sm backdrop-blur">
              {property.propertyType || property.category || "Property"}
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/30 to-transparent" />
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#0b4d91]">
                {property.propertyCategory || property.category || "Property"}
              </p>
              <h3 className="mt-1.5 line-clamp-2 text-base font-bold leading-6 text-slate-900 sm:text-lg">
                {property.title || "Untitled Property"}
              </h3>
            </div>
            <ArrowUpRight className="mt-1 h-5 w-5 shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0b4d91]" />
          </div>

          <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-500">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0b4d91]" />
            <span className="line-clamp-2">{location}</span>
          </p>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xl font-extrabold tracking-tight text-[#00366c] sm:text-2xl">
              {formatPrice(property)}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <BedDouble className="h-4 w-4 text-slate-400" />
                {property.beds} {property.beds === 1 ? "Bed" : "Beds"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bath className="h-4 w-4 text-slate-400" />
                {property.baths} {property.baths === 1 ? "Bath" : "Baths"}
              </span>
              {property.sqft ? (
                <span className="inline-flex items-center gap-1.5">
                  <Ruler className="h-4 w-4 text-slate-400" />
                  {property.sqft}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}

export default function ExplorePropertyListings({
  properties,
}: ExplorePropertyListingsProps) {
  return (
    <section aria-label="Property listings">
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Explore properties
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Find a place that fits your next move.
          </p>
        </div>

        <p className="text-sm font-medium text-slate-500">
          {properties.length}{" "}
          {properties.length === 1 ? "property" : "properties"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
        {properties.map((property) => (
          <PropertyListingCard key={property.id} property={property} />
        ))}
      </div>
    </section>
  );
}
