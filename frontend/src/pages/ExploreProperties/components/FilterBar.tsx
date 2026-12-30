import type { PropertyFilter } from "../types";

interface FilterBarProps {
  activeFilters: PropertyFilter[];
  onToggle: (filter: PropertyFilter) => void;
}

const filters: PropertyFilter[] = [
  "Price",
  "Beds",
  "Baths",
  "Property Type",
  "Verified Only",
];

export default function FilterBar({
  activeFilters,
  onToggle,
}: FilterBarProps) {
  return (
    <div className="mb-6 flex items-center gap-3 overflow-x-auto pb-1">
      <button
        type="button"
        className="flex shrink-0 items-center gap-2 rounded-full bg-[#00366c] px-4 py-2 text-sm font-semibold text-white"
      >
        <span className="material-symbols-outlined text-[18px]">
          tune
        </span>
        Filters
      </button>

      <div className="h-6 w-px shrink-0 bg-[#c2c6d2]" />

      {filters.map((filter) => {
        const active = activeFilters.includes(filter);

        return (
          <button
            key={filter}
            type="button"
            onClick={() => onToggle(filter)}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold transition ${
              active
                ? "border-[#00366c] bg-[#00366c] text-white"
                : "border-[#c2c6d2] bg-white text-[#424751] hover:border-[#00366c]"
            }`}
          >
            {filter === "Verified Only" && (
              <span
                className="material-symbols-outlined text-[18px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                verified
              </span>
            )}

            {filter}
          </button>
        );
      })}
    </div>
  );
}
