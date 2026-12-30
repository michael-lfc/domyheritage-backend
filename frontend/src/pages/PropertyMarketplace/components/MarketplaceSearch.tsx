import { MapPin, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

interface Props {
  onSearch?: (value: string) => void;
}

export default function MarketplaceSearch({ onSearch }: Props) {
  const [value, setValue] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSearch?.(value);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#c2c6d2] bg-white p-2 shadow-sm"
    >
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="flex flex-1 items-center gap-3 rounded-xl bg-[#f2f4f7] px-4 py-3">
          <Search size={19} className="shrink-0 text-[#737782]" />

          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Search heritage properties..."
            className="w-full border-none bg-transparent p-0 text-sm text-[#191c1e] outline-none placeholder:text-[#737782] focus:ring-0"
          />
        </div>

        <button
          type="button"
          className="flex items-center justify-center gap-2 rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm font-semibold text-[#424751] md:hidden"
        >
          <SlidersHorizontal size={17} />
          Filters
        </button>

        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
        >
          <Search size={17} />
          Search
        </button>
      </div>

      <div className="mt-2 hidden items-center gap-2 px-2 text-xs text-[#737782] md:flex">
        <MapPin size={14} />
        Search by city, neighborhood, property type or landmark
      </div>
    </form>
  );
}
