import { Link } from "react-router-dom";
import type { Stay } from "../types";

interface StayCardProps {
  stay: Stay;
}

const StayCard = ({ stay }: StayCardProps) => {
  return (
    <article className="group min-w-[320px] overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl md:min-w-[390px]">
      <div className="relative h-64 overflow-hidden">
        <img
          src={stay.image}
          alt={stay.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <button
          type="button"
          aria-label={`Save ${stay.name}`}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#00366c] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
        >
          <span className="material-symbols-outlined">favorite</span>
        </button>

        {stay.badge && (
          <span className="absolute bottom-4 left-4 rounded-full bg-[#ffc641] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#261a00]">
            {stay.badge}
          </span>
        )}
      </div>

      <div className="p-4">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h3 className="text-xl font-semibold text-[#00366c]">
            {stay.name}
          </h3>

          <div className="flex shrink-0 items-center gap-1 text-[#795900]">
            <span
              className="material-symbols-outlined text-base"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              star
            </span>

            <span className="text-xs font-bold">{stay.rating}</span>
          </div>
        </div>

        <p className="mb-4 text-sm leading-6 text-[#424751]">
          {stay.location} • {stay.guests} Guests • {stay.bedrooms}{" "}
          {stay.bedrooms === 1 ? "Bedroom" : "Bedrooms"}
        </p>

        <div className="flex items-center justify-between border-t border-[#c2c6d2] pt-4">
          <p className="text-xl font-bold text-[#00366c]">
            {stay.currency}
            {stay.price.toLocaleString()}
            <span className="text-sm font-normal text-[#424751]">
              {" "}
              / night
            </span>
          </p>

          <Link
            to={`/book-stay/${stay.id}`}
            aria-label={`View ${stay.name}`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#00366c] transition-colors hover:bg-[#e6e8eb]"
          >
            <span className="material-symbols-outlined">
              chevron_right
            </span>
          </Link>
        </div>
      </div>
    </article>
  );
};

export default StayCard;
