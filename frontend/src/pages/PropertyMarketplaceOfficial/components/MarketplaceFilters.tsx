import { X } from "lucide-react";
import type { MarketplaceFilters as FilterState } from "../types";

interface MarketplaceFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onClose: () => void;
  onClear: () => void;
  open: boolean;
}

const MarketplaceFilters = ({
  filters,
  onChange,
  onClose,
  onClear,
  open,
}: MarketplaceFiltersProps) => {
  if (!open) {
    return null;
  }

  const update = <K extends keyof FilterState>(
    key: K,
    value: FilterState[K],
  ) => {
    onChange({
      ...filters,
      [key]: value,
    });
  };

  return (
    <div className="fixed inset-0 z-[70]">
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#00366c]">Filters</h2>
            <p className="text-xs text-slate-500">
              Refine the marketplace listings
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <FilterField label="City">
            <input
              value={filters.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="e.g. Lagos"
              className="filter-input"
            />
          </FilterField>

          <FilterField label="State">
            <input
              value={filters.state}
              onChange={(event) => update("state", event.target.value)}
              placeholder="e.g. Lagos State"
              className="filter-input"
            />
          </FilterField>

          <FilterField label="Category">
            <select
              value={filters.category}
              onChange={(event) => update("category", event.target.value)}
              className="filter-input"
            >
              <option value="">All categories</option>
              <option value="buy">Buy</option>
              <option value="lease">Lease</option>
              <option value="rent">Rent</option>
              <option value="shortlet">Shortlet</option>
              <option value="invest">InvestmentOpportunities</option>
            </select>
          </FilterField>

          <FilterField label="Property Type">
            <input
              value={filters.property_type}
              onChange={(event) =>
                update("property_type", event.target.value)
              }
              placeholder="e.g. Apartment"
              className="filter-input"
            />
          </FilterField>

          <div className="grid grid-cols-2 gap-3">
            <FilterField label="Minimum Price">
              <input
                type="number"
                min="0"
                value={filters.min_price}
                onChange={(event) =>
                  update("min_price", event.target.value)
                }
                placeholder="0"
                className="filter-input"
              />
            </FilterField>

            <FilterField label="Maximum Price">
              <input
                type="number"
                min="0"
                value={filters.max_price}
                onChange={(event) =>
                  update("max_price", event.target.value)
                }
                placeholder="Any"
                className="filter-input"
              />
            </FilterField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FilterField label="Bedrooms">
              <select
                value={filters.bedrooms}
                onChange={(event) =>
                  update("bedrooms", event.target.value)
                }
                className="filter-input"
              >
                <option value="">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
                <option value="4">4+</option>
                <option value="5">5+</option>
              </select>
            </FilterField>

            <FilterField label="Bathrooms">
              <select
                value={filters.bathrooms}
                onChange={(event) =>
                  update("bathrooms", event.target.value)
                }
                className="filter-input"
              >
                <option value="">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
                <option value="4">4+</option>
                <option value="5">5+</option>
              </select>
            </FilterField>
          </div>

          <FilterField label="Availability">
            <select
              value={filters.availability_status}
              onChange={(event) =>
                update("availability_status", event.target.value)
              }
              className="filter-input"
            >
              <option value="">Any status</option>
              <option value="available">Available</option>
            </select>
          </FilterField>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Verified properties
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Show only verified listings
              </p>
            </div>

            <input
              type="checkbox"
              checked={filters.is_verified}
              onChange={(event) =>
                update("is_verified", event.target.checked)
              }
              className="h-5 w-5 rounded border-slate-300 text-[#00366c] focus:ring-[#00366c]"
            />
          </label>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Yield filter
            </p>
            <p className="mt-1 text-xs leading-5 text-amber-700">
              Yield filtering is not included because the current property
              listing API does not expose a yield query parameter.
            </p>
          </div>
        </div>

        <div className="flex gap-3 border-t border-slate-200 p-5">
          <button
            type="button"
            onClick={onClear}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
          >
            Apply Filters
          </button>
        </div>
      </aside>

      <style>{`
        .filter-input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid rgb(226 232 240);
          background: white;
          padding: 0.7rem 0.8rem;
          font-size: 0.875rem;
          outline: none;
        }
        .filter-input:focus {
          border-color: #00366c;
          box-shadow: 0 0 0 2px rgb(0 54 108 / 0.1);
        }
      `}</style>
    </div>
  );
};

interface FilterFieldProps {
  label: string;
  children: React.ReactNode;
}

const FilterField = ({ label, children }: FilterFieldProps) => (
  <div>
    <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </label>
    {children}
  </div>
);

export default MarketplaceFilters;
