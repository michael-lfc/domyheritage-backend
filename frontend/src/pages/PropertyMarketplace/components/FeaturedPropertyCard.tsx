import { Bath, BedDouble, Heart, MapPin, Ruler, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { FeaturedProperty } from "../types";

interface Props {
  property: FeaturedProperty;
}

export default function FeaturedPropertyCard({ property }: Props) {
  const [favorite, setFavorite] = useState(false);

  return (
    <article className="group min-w-[300px] overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg md:min-w-[370px]">
      <div className="relative h-60 overflow-hidden">
        <img
          src={property.image}
          alt={property.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {property.verified && (
          <div className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#715300] shadow-md">
            <ShieldCheck size={14} />
            Verified
          </div>
        )}

        <button
          type="button"
          aria-label={`Favorite ${property.name}`}
          onClick={() => setFavorite((current) => !current)}
          className="absolute right-4 top-4 rounded-full bg-white/85 p-2.5 text-[#00366c] shadow-sm backdrop-blur-md transition hover:bg-white"
        >
          <Heart
            size={19}
            fill={favorite ? "currentColor" : "none"}
          />
        </button>
      </div>

      <div className="p-4">
        <div className="mb-2 flex items-start justify-between gap-4">
          <h3 className="truncate text-lg font-semibold text-[#00366c]">
            {property.name}
          </h3>

          <span className="shrink-0 font-bold text-[#795900]">
            {property.price}
          </span>
        </div>

        <p className="mb-4 flex items-center gap-1 text-sm text-[#424751]">
          <MapPin size={15} />
          {property.location}
        </p>

        <div className="flex flex-wrap gap-4 border-t border-[#c2c6d2] pt-3 text-xs font-medium text-[#424751]">
          {property.beds && (
            <span className="flex items-center gap-1">
              <BedDouble size={16} />
              {property.beds} Bed
            </span>
          )}

          {property.baths && (
            <span className="flex items-center gap-1">
              <Bath size={16} />
              {property.baths} Bath
            </span>
          )}

          {property.feature && (
            <span className="flex items-center gap-1">
              <ShieldCheck size={16} />
              {property.feature}
            </span>
          )}

          <span className="flex items-center gap-1">
            <Ruler size={16} />
            {property.area}
          </span>
        </div>
      </div>
    </article>
  );
}
