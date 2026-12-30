import { useState } from "react";
import {
  ChevronDown,
  DollarSign,
  MapPin,
  SlidersHorizontal,
  X,
} from "lucide-react";

interface SearchFiltersProps {
  location: string;
  propertyType: string;
  priceRange: string;
  onLocationChange: (value: string) => void;
  onPropertyTypeChange: (value: string) => void;
  onPriceRangeChange: (value: string) => void;
}

const propertyTypes = [
  "All Property Types",
  "Apartment",
  "House",
  "Land",
  "Estate",
  "Residence",
  "Commercial",
  "Office",
  "Duplex",
  "Villa",
  "Studio",
];

const priceRanges = [
  { label: "Any Price", value: "" },
  { label: "Under ₦10 million", value: "under:10000000" },
  { label: "₦10 million – ₦50 million", value: "10000000-50000000" },
  { label: "₦50 million – ₦100 million", value: "50000000-100000000" },
  { label: "₦100 million – ₦500 million", value: "100000000-500000000" },
  { label: "₦500 million and above", value: "over:500000000" },
  { label: "Under ₦50 million", value: "under:50000000" },
  { label: "Under ₦100 million", value: "under:100000000" },
  { label: "Under £1 million", value: "under:1000000" },
  { label: "£1 million – £3 million", value: "1000000-3000000" },
  { label: "Above £3 million", value: "over:3000000" },
];

function FilterSelect({
  icon,
  value,
  onChange,
  options,
  ariaLabel,
}: {
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  ariaLabel: string;
}) {
  return (
    <label className="relative flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 transition focus-within:border-[#00366c]">
      <span className="shrink-0 text-slate-400">{icon}</span>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 appearance-none border-0 bg-transparent pr-5 text-sm font-semibold outline-none focus:ring-0"
      >
        {options.map((option) => (
          <option key={option.value || "__empty"} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={15}
        className="pointer-events-none shrink-0 text-slate-400"
      />
    </label>
  );
}

export default function SearchFilters({
  location,
  propertyType,
  priceRange,
  onLocationChange,
  onPropertyTypeChange,
  onPriceRangeChange,
}: SearchFiltersProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const clearFilters = () => {
    onLocationChange("");
    onPropertyTypeChange("");
    onPriceRangeChange("");
  };

  const hasFilters = Boolean(location || propertyType || priceRange);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-[210px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 focus-within:border-[#00366c] sm:flex-none">
          <MapPin size={17} className="shrink-0 text-slate-400" />
          <input
            type="search"
            aria-label="Filter by place"
            value={location}
            onChange={(event) => onLocationChange(event.target.value)}
            placeholder="City, state or country"
            className="min-w-0 w-full border-0 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-slate-400 focus:ring-0 sm:w-48"
          />
          {location && (
            <button
              type="button"
              aria-label="Clear place"
              onClick={() => onLocationChange("")}
              className="text-slate-400 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          )}
        </label>

        <FilterSelect
          icon={
            <span className="material-symbols-outlined text-lg">
              domain
            </span>
          }
          ariaLabel="Property type"
          value={propertyType}
          onChange={onPropertyTypeChange}
          options={[
            { label: "All Property Types", value: "" },
            ...propertyTypes.slice(1).map((type) => ({
              label: type,
              value: type,
            })),
          ]}
        />

        <FilterSelect
          icon={<DollarSign size={17} />}
          ariaLabel="Price range"
          value={priceRange}
          onChange={onPriceRangeChange}
          options={priceRanges}
        />

        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((open) => !open)}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            advancedOpen
              ? "bg-[#00366c]/10 text-[#00366c]"
              : "text-[#00366c] hover:bg-[#00366c]/5"
          }`}
        >
          <SlidersHorizontal size={17} />
          Advanced Filters
          <ChevronDown
            size={15}
            className={`transition-transform ${advancedOpen ? "rotate-180" : ""}`}
          />
        </button>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            Clear filters
          </button>
        )}
      </div>

      {advancedOpen && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Advanced property filters
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Refine results by location, property category and price.
                Changes apply immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={clearFilters}
              className="self-start rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:self-auto"
            >
              Reset all filters
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600">
              Location
              <input
                value={location}
                onChange={(event) => onLocationChange(event.target.value)}
                placeholder="Enter city, state or country"
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#00366c]"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600">
              Property category
              <select
                value={propertyType}
                onChange={(event) => onPropertyTypeChange(event.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#00366c]"
              >
                <option value="">All property types</option>
                {propertyTypes.slice(1).map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600">
              Price range
              <select
                value={priceRange}
                onChange={(event) => onPriceRangeChange(event.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#00366c]"
              >
                {priceRanges.map((range) => (
                  <option key={range.value || "__empty"} value={range.value}>
                    {range.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
