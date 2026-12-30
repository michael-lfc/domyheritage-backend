import {
  Bath,
  BedDouble,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import type { RecommendedProperty } from "../types";

interface Props {
  property: RecommendedProperty;
}

export default function RecommendedPropertyCard({
  property,
}: Props) {
  return (
    <article className="group flex gap-4 rounded-[20px] border border-[#c2c6d2] bg-white p-3 transition hover:border-[#00366c]/30 hover:shadow-sm">
      <div className="h-32 w-32 shrink-0 overflow-hidden rounded-xl md:h-40 md:w-48">
        <img
          src={property.image}
          alt={property.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-1">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="truncate text-sm font-bold text-[#00366c] md:text-base">
              {property.name}
            </h3>

            <span className="shrink-0 font-bold text-[#795900]">
              {property.price}
            </span>
          </div>

          <p className="mt-1 flex items-center gap-1 text-xs text-[#424751]">
            <MapPin size={13} />
            {property.location}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#424751]">
          <span className="flex items-center gap-1">
            <BedDouble size={15} />
            {property.beds}
          </span>

          <span className="flex items-center gap-1">
            <Bath size={15} />
            {property.baths}
          </span>

          <span
            className={
              property.statusTone === "primary"
                ? "flex items-center gap-1 font-semibold text-[#00366c]"
                : "flex items-center gap-1 font-semibold text-[#795900]"
            }
          >
            <CheckCircle2 size={15} />
            {property.status}
          </span>
        </div>

        <p className="mt-2 hidden text-sm leading-6 text-[#424751] md:block">
          {property.description}
        </p>
      </div>
    </article>
  );
}
