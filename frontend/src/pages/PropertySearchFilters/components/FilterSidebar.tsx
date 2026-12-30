import { Search, RotateCcw } from "lucide-react";

type PropertyType = "All" | "Residential" | "Commercial" | "Land";
type YieldRange = "All" | "4% - 6%" | "6% - 8%" | "8% - 10%" | "10%+";

interface FilterSidebarProps {
  keyword: string;
  location: string;
  propertyType: PropertyType;
  yieldRange: YieldRange;
  price: number;
  investmentGrades: string[];
  setKeyword: (value: string) => void;
  setLocation: (value: string) => void;
  setPropertyType: (value: PropertyType) => void;
  setYieldRange: (value: YieldRange) => void;
  setPrice: (value: number) => void;
  toggleGrade: (value: string) => void;
  resetFilters: () => void;
}

const propertyTypes: PropertyType[] = [
  "All",
  "Residential",
  "Commercial",
  "Land",
];

const yieldRanges: YieldRange[] = [
  "4% - 6%",
  "6% - 8%",
  "8% - 10%",
  "10%+",
];

const grades = [
  "Grade A+",
  "Grade A",
  "Grade B",
];

export default function FilterSidebar({
  keyword,
  location,
  propertyType,
  yieldRange,
  price,
  investmentGrades,
  setKeyword,
  setLocation,
  setPropertyType,
  setYieldRange,
  setPrice,
  toggleGrade,
  resetFilters,
}: FilterSidebarProps) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Filters
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Refine your property search
          </p>
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="flex items-center gap-1 text-xs font-semibold text-gray-500 transition hover:text-[#00366c]"
        >
          <RotateCcw size={13} />
          Reset
        </button>
      </div>

      <div className="space-y-6">
        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Keyword
          </label>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Search properties..."
              aria-label="Search properties by keyword"
              className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-3 text-sm text-gray-700 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Location
          </label>

          <select
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            className="h-11 w-full rounded-xl border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none focus:border-[#00366c] focus:ring-[#00366c]"
          >
            <option>All Locations</option>
            <option>London</option>
            <option>Dubai</option>
            <option>New York</option>
            <option>Singapore</option>
            <option>Lagos</option>
            <option>Abuja</option>
          </select>
        </div>

        <div>
          <label className="mb-3 block text-sm font-semibold text-gray-700">
            Property Type
          </label>

          <div className="flex flex-wrap gap-2">
            {propertyTypes.map((type) => {
              const active = propertyType === type;

              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPropertyType(type)}
                  className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-[#00366c] bg-[#00366c] text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-[#00366c] hover:text-[#00366c]"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-700">
              Maximum Price
            </label>

            <span className="text-xs font-bold text-[#00366c]">
              {price >= 50 ? "$50M+" : `Up to $${price}M`}
            </span>
          </div>

          <input
            type="range"
            min="1"
            max="50"
            value={price}
            onChange={(event) => setPrice(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-[#00366c]"
          />

          <div className="mt-2 flex justify-between text-[11px] text-gray-400">
            <span>$1M</span>
            <span>$25M</span>
            <span>$50M+</span>
          </div>
        </div>

        <div>
          <label className="mb-3 block text-sm font-semibold text-gray-700">
            Expected Yield
          </label>

          <div className="grid grid-cols-2 gap-2">
            {yieldRanges.map((range) => {
              const active = yieldRange === range;

              return (
                <button
                  key={range}
                  type="button"
                  onClick={() => setYieldRange(range)}
                  className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#00366c] bg-[#00366c]/10 text-[#00366c]"
                      : "border-gray-200 text-gray-600 hover:border-[#00366c] hover:text-[#00366c]"
                  }`}
                >
                  {range}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-3 block text-sm font-semibold text-gray-700">
            Investment Grade
          </label>

          <div className="space-y-3">
            {grades.map((grade) => (
              <label
                key={grade}
                className="flex cursor-pointer items-center gap-3"
              >
                <input
                  type="checkbox"
                  checked={investmentGrades.includes(grade)}
                  onChange={() => toggleGrade(grade)}
                  className="h-4 w-4 rounded border-gray-300 text-[#00366c] focus:ring-[#00366c]"
                />

                <span className="text-sm text-gray-600">
                  {grade}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
