import { Link } from "react-router-dom";
import type { Stay } from "../types";
import StayCard from "./StayCard";

interface TrendingStaysProps {
  stays: Stay[];
}

const TrendingStays = ({ stays }: TrendingStaysProps) => {
  return (
    <section className="mt-12 md:mt-16">
      <div className="mx-auto max-w-[1280px] px-5 md:px-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#795900]">
              Top Rated
            </span>

            <h2 className="mt-1 text-2xl font-bold text-[#00366c] md:text-3xl">
              Trending Stays
            </h2>
          </div>

          <Link
            to="/search"
            className="flex items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
          >
            View all
            <span className="material-symbols-outlined text-lg">
              arrow_forward
            </span>
          </Link>
        </div>

        {stays.length > 0 ? (
          <div className="-mx-5 flex gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:-mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
            {stays.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#c2c6d2] bg-white p-10 text-center">
            <span className="material-symbols-outlined text-4xl text-[#737782]">
              search_off
            </span>

            <h3 className="mt-3 font-semibold text-[#00366c]">
              No stays found
            </h3>

            <p className="mt-1 text-sm text-[#424751]">
              Try searching for another destination.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

export default TrendingStays;
