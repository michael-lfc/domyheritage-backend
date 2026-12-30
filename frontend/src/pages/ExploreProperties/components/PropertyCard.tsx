import { useState } from "react";
import type { Property } from "../types";

interface PropertyCardProps {
  property: Property;
  onFavorite?: (property: Property) => void;
}

export default function PropertyCard({
  property,
  onFavorite,
}: PropertyCardProps) {
  const [favorite, setFavorite] = useState(false);

  const handleFavorite = () => {
    setFavorite((current) => !current);
    onFavorite?.(property);
  };

  return (
    <article className="group overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-64 overflow-hidden">
        <img
          src={property.image}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {property.verified && (
          <div className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#715300] shadow-sm">
            <span
              className="material-symbols-outlined text-[14px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified
            </span>
            Verified
          </div>
        )}

        <button
          type="button"
          onClick={handleFavorite}
          aria-label={
            favorite ? "Remove from favorites" : "Add to favorites"
          }
          className={`absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md transition ${
            favorite
              ? "bg-white text-[#ba1a1a]"
              : "bg-white/20 text-white hover:bg-white hover:text-[#ba1a1a]"
          }`}
        >
          <span
            className="material-symbols-outlined"
            style={{
              fontVariationSettings: favorite
                ? "'FILL' 1"
                : "'FILL' 0",
            }}
          >
            favorite
          </span>
        </button>
      </div>

      <div className="p-4">
        <div className="mb-1 flex items-start justify-between gap-4">
          <h3 className="text-2xl font-semibold tracking-tight text-[#00366c]">
            {property.price}
          </h3>

          <span className="pt-1 text-[11px] font-medium uppercase tracking-wider text-[#737782]">
            {property.category}
          </span>
        </div>

        <p className="mb-3 flex items-center gap-1 text-[16px] text-[#191c1e]">
          <span className="material-symbols-outlined text-[18px] text-[#737782]">
            location_on
          </span>
          {property.location}
        </p>

        <div className="flex gap-4 border-t border-[#c2c6d2] pt-3">
          <div className="flex items-center gap-1 text-xs font-medium text-[#424751]">
            <span className="material-symbols-outlined text-[18px]">
              bed
            </span>
            {property.beds} Beds
          </div>

          <div className="flex items-center gap-1 text-xs font-medium text-[#424751]">
            <span className="material-symbols-outlined text-[18px]">
              bathtub
            </span>
            {property.baths} Baths
          </div>

          <div className="flex items-center gap-1 text-xs font-medium text-[#424751]">
            <span className="material-symbols-outlined text-[18px]">
              square_foot
            </span>
            {property.sqft}
          </div>
        </div>
      </div>
    </article>
  );
}
