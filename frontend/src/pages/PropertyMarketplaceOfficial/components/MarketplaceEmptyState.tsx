import { SearchX } from "lucide-react";

interface MarketplaceEmptyStateProps {
  onClear: () => void;
}

const MarketplaceEmptyState = ({
  onClear,
}: MarketplaceEmptyStateProps) => {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <SearchX size={25} />
      </div>

      <h3 className="mt-5 text-lg font-bold text-slate-900">
        No properties found
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        No marketplace properties match your current search and filters.
        Try broadening your search or clearing some filters.
      </p>

      <button
        type="button"
        onClick={onClear}
        className="mt-6 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
      >
        Clear Filters
      </button>
    </div>
  );
};

export default MarketplaceEmptyState;
