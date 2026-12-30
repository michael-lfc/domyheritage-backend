import type { TransactionDirection } from "../types";

export type TransactionFilter = "all" | TransactionDirection;

interface TransactionFiltersProps {
  value: TransactionFilter;
  onChange: (value: TransactionFilter) => void;
}

export default function TransactionFilters({
  value,
  onChange,
}: TransactionFiltersProps) {
  const filters: Array<{
    label: string;
    value: TransactionFilter;
  }> = [
    { label: "All", value: "all" },
    { label: "In", value: "in" },
    { label: "Out", value: "out" },
  ];

  return (
    <div className="flex gap-2">
      {filters.map((filter) => {
        const active = value === filter.value;

        return (
          <button
            key={filter.value}
            type="button"
            onClick={() => onChange(filter.value)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              active
                ? "bg-[#00366c] text-white"
                : "bg-[#eceef1] text-[#424751] hover:bg-[#c2c6d2]"
            }`}
          >
            {filter.label}
          </button>
        );
      })}
    </div>
  );
}
