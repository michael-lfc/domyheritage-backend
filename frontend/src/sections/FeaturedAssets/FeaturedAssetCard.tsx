import Text from "../../components/Text";
import type { Property } from "./data";

interface FeaturedAssetCardProps {
  property: Property;
}

export default function FeaturedAssetCard({
  property,
}: FeaturedAssetCardProps) {
  return (
    <article
      className="
        group
        min-w-[400px]
        snap-start
        cursor-pointer
        overflow-hidden
        rounded-[20px]
        border border-[#E0E3E6]
        bg-white
        transition-all
        duration-300
        hover:shadow-xl
      "
    >
      <div className="relative h-64 overflow-hidden rounded-t-[20px]">
        <img
          src={property.image}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        <span
          className={`absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white ${property.badgeColor}`}
        >
          {property.badge}
        </span>
      </div>

      <div className="p-6">
        <h3 className="mb-1 text-2xl font-bold text-[#00366C]">
          {property.title}
        </h3>

        <Text className="mb-6 flex items-center gap-1 text-[#6B7280]">
          <span>📍</span>
          {property.location}
        </Text>

        <div className="grid grid-cols-2 gap-6 border-t border-[#E0E3E6] pt-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#737782]">
              {property.metricLabel}
            </p>

            <p className="mt-1 text-2xl font-bold text-[#00366C]">
              {property.metricValue}
            </p>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wider text-[#737782]">
              Min. Entry
            </p>

            <p className="mt-1 text-2xl font-bold text-[#D4A017]">
              {property.minimum}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
