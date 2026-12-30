import {
  Building2,
  KeyRound,
  LandPlot,
  ShoppingBag,
} from "lucide-react";
import type { MarketplaceCategory } from "../types";

interface Props {
  activeCategory: MarketplaceCategory;
  onChange: (category: MarketplaceCategory) => void;
}

const categories = [
  {
    id: "buy" as const,
    label: "Buy",
    icon: ShoppingBag,
  },
  {
    id: "rent" as const,
    label: "Rent",
    icon: KeyRound,
  },
  {
    id: "land" as const,
    label: "Land",
    icon: LandPlot,
  },
  {
    id: "commercial" as const,
    label: "Commercial",
    icon: Building2,
  },
];

export default function MarketplaceCategoryTabs({
  activeCategory,
  onChange,
}: Props) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
      {categories.map(({ id, label, icon: Icon }) => {
        const active = activeCategory === id;

        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={[
              "flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5",
              "text-sm font-semibold transition-all active:scale-95",
              active
                ? "bg-[#00366c] text-white shadow-sm"
                : "bg-[#e6e8eb] text-[#424751] hover:bg-[#dfe2e6]",
            ].join(" ")}
          >
            <Icon size={17} strokeWidth={2} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
