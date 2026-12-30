import { ArrowDownAZ } from "lucide-react";
import type { MarketplaceSort as MarketplaceSortType } from "../types";

interface MarketplaceSortProps {
  value: MarketplaceSortType;
  onChange: (value: MarketplaceSortType) => void;
}

export default function MarketplaceSort({
  value,
  onChange,
}: MarketplaceSortProps) {
  return (
    <div className="flex items-center gap-2">
      <ArrowDownAZ size={17} className="text-slate-400" />

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value as MarketplaceSortType)
        }
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#00366c]"
        aria-label="Sort properties"
      >
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
        <option value="price_asc">Price: Low to High</option>
        <option value="price_desc">Price: High to Low</option>
      </select>
    </div>
  );
}
