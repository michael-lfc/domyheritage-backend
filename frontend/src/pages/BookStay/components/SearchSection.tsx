import type { SearchSectionProps } from "../types";

const SearchSection = ({
  destination,
  guests,
  checkIn,
  checkOut,
  onDestinationChange,
  onGuestsChange,
  onCheckInChange,
  onCheckOutChange,
}: SearchSectionProps) => {
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <section className="px-5 md:px-12">
      <div className="mx-auto -mt-2 max-w-[1280px] md:-mt-4">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#c2c6d2] bg-white p-2 shadow-xl md:p-3"
        >
          <div className="grid gap-2 md:grid-cols-[1.35fr_1fr_1fr_0.8fr_auto]">
            <label className="flex min-h-[58px] items-center gap-2 rounded-xl bg-[#f2f4f7] px-4 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00366c]">
              <span className="material-symbols-outlined text-[#737782]">
                location_on
              </span>

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                  Destination
                </span>

                <input
                  value={destination}
                  onChange={(event) =>
                    onDestinationChange(event.target.value)
                  }
                  className="w-full border-0 bg-transparent p-0 text-sm text-[#191c1e] outline-none placeholder:text-[#737782] focus:ring-0"
                  placeholder="Where are you going?"
                />
              </span>
            </label>

            <label className="flex min-h-[58px] items-center gap-2 rounded-xl bg-[#f2f4f7] px-4 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00366c]">
              <span className="material-symbols-outlined text-[#737782]">
                calendar_today
              </span>

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                  Check-in
                </span>

                <input
                  type="date"
                  value={checkIn}
                  onChange={(event) => onCheckInChange(event.target.value)}
                  className="w-full border-0 bg-transparent p-0 text-sm text-[#191c1e] outline-none focus:ring-0"
                />
              </span>
            </label>

            <label className="flex min-h-[58px] items-center gap-2 rounded-xl bg-[#f2f4f7] px-4 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00366c]">
              <span className="material-symbols-outlined text-[#737782]">
                calendar_today
              </span>

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                  Check-out
                </span>

                <input
                  type="date"
                  value={checkOut}
                  onChange={(event) => onCheckOutChange(event.target.value)}
                  className="w-full border-0 bg-transparent p-0 text-sm text-[#191c1e] outline-none focus:ring-0"
                />
              </span>
            </label>

            <label className="flex min-h-[58px] items-center gap-2 rounded-xl bg-[#f2f4f7] px-4 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00366c]">
              <span className="material-symbols-outlined text-[#737782]">
                group
              </span>

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#737782]">
                  Guests
                </span>

                <select
                  value={guests}
                  onChange={(event) => onGuestsChange(event.target.value)}
                  className="w-full border-0 bg-transparent p-0 text-sm text-[#191c1e] outline-none focus:ring-0"
                >
                  <option value="">Any</option>
                  <option value="1">1 guest</option>
                  <option value="2">2 guests</option>
                  <option value="3">3 guests</option>
                  <option value="4">4 guests</option>
                  <option value="5">5 guests</option>
                  <option value="6">6 guests</option>
                  <option value="7">7 guests</option>
                  <option value="8">8+ guests</option>
                </select>
              </span>
            </label>

            <button
              type="submit"
              className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 font-semibold text-white transition-all hover:bg-[#0b4d91] active:scale-[0.98]"
            >
              <span className="material-symbols-outlined">search</span>
              <span>Search</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default SearchSection;
