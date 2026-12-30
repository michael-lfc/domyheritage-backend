import { Link } from "react-router-dom";
import {
  BedDouble,
  Bath,
  Maximize,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import type { PropertySearchResult } from "../types";

interface PropertyResultCardProps {
  property: PropertySearchResult;
  featured?: boolean;
}

export default function PropertyResultCard({
  property,
  featured = false,
}: PropertyResultCardProps) {
  return (
    <article
      className={[
        "group overflow-hidden rounded-[20px] border border-slate-200 bg-white transition-all duration-300",
        "hover:-translate-y-1 hover:shadow-xl",
        featured ? "md:col-span-8" : "",
      ].join(" ")}
    >
      <div className={featured ? "relative h-80 overflow-hidden" : "relative h-48 overflow-hidden"}>
        <img
          src={property.image}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        <div className="absolute left-4 top-4 flex gap-2">
          {property.status && (
            <span className="rounded-full bg-[#00366c] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              {property.status}
            </span>
          )}

          {property.premium && (
            <span className="rounded-full bg-[#D4A017] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              Premium
            </span>
          )}
        </div>
      </div>

      <div className="p-5 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-slate-900">
              {property.title}
            </h3>

            <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
              <MapPin size={17} />
              <span>{property.location}</span>
            </div>

            <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-700">
              <span className="flex items-center gap-2">
                <BedDouble size={17} className="text-[#00366c]" />
                {property.beds} Beds
              </span>

              <span className="flex items-center gap-2">
                <Bath size={17} className="text-[#00366c]" />
                {property.baths} Baths
              </span>

              <span className="flex items-center gap-2">
                <Maximize size={17} className="text-[#00366c]" />
                {property.area}
              </span>
            </div>
          </div>

          <div className="shrink-0 md:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Estimated Value
            </p>

            <p className="mt-1 text-xl font-bold text-[#00366c]">
              {property.price}
            </p>

            <Link
              to={`/properties/${property.id}`}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] md:w-auto"
            >
              View Detail
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
