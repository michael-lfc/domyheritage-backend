import type { Property } from "../types";
import PropertyCard from "./PropertyCard";

interface PropertyGridProps {
  properties: Property[];
}

export default function PropertyGrid({
  properties,
}: PropertyGridProps) {
  if (properties.length === 0) {
    return (
      <div className="rounded-[20px] border border-[#c2c6d2] bg-white py-20 text-center">
        <span className="material-symbols-outlined mb-3 text-5xl text-[#737782]">
          search_off
        </span>
        <h3 className="text-xl font-semibold text-[#00366c]">
          No properties found
        </h3>
        <p className="mt-2 text-sm text-[#424751]">
          Try adjusting your search or filters.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-6">
      {properties.map((property) => (
        <PropertyCard key={property.id} property={property} />
      ))}
    </div>
  );
}
