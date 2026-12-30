import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ChevronDown,
  Grid2X2,
  List,
  MapPin,
  Search as SearchIcon,
  SlidersHorizontal,
} from "lucide-react";

import PropertyResultCard from "../components/PropertyResultCard";
import InvestmentOpportunitiesResultCard from "../components/InvestmentOpportunitiesResultCard";
import DocumentResultCard from "../components/DocumentResultCard";
import SearchFilters from "../components/SearchFilters";
import { searchResults } from "../data/searchResults";
import type { SearchResult } from "../types";

function matchesSearch(result: SearchResult, query: string) {
  if (!query.trim()) {
    return true;
  }

  const searchableText = Object.values(result)
    .filter((value) => typeof value === "string")
    .join(" ")
    .toLowerCase();

  return searchableText.includes(query.trim().toLowerCase());
}

export default function DesktopGlobalSearchResults() {
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  const [location, setLocation] = useState("London, UK");
  const [propertyType, setPropertyType] = useState("Property Type");
  const [priceRange, setPriceRange] = useState("Price Range");

  const [listView, setListView] = useState(false);

  const results = useMemo(() => {
    return searchResults.filter((result) => {
      if (!matchesSearch(result, query)) {
        return false;
      }

      if (
        location !== "All Locations" &&
        result.type === "property" &&
        !result.location.includes(location.split(",")[0])
      ) {
        return false;
      }

      if (
        propertyType !== "Property Type" &&
        result.type === "property" &&
        result.propertyType !== propertyType
      ) {
        return false;
      }

      return true;
    });
  }, [query, location, propertyType]);

  const properties = results.filter(
    (result) => result.type === "property"
  );

  const investments = results.filter(
    (result) => result.type === "investment"
  );

  const documents = results.filter(
    (result) => result.type === "document"
  );

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuery(searchInput);
  };

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-12 py-10 text-[#191c1e]">
      <div className="mx-auto max-w-[1280px]">
        {/* Search */}
        <section className="mb-10">
          <form
            onSubmit={handleSearch}
            className="relative flex items-center rounded-xl bg-[#f2f4f7] transition focus-within:ring-2 focus-within:ring-[#00366c]/20"
          >
            <SearchIcon
              size={23}
              className="absolute left-5 text-[#737782]"
            />

            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search properties, assets, or documents..."
              className="w-full rounded-xl border-0 bg-transparent py-5 pl-14 pr-32 text-lg text-[#191c1e] outline-none placeholder:text-[#737782] focus:ring-0"
            />

            <button
              type="submit"
              className="absolute right-3 rounded-lg bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              Search
            </button>
          </form>

          {/* Filters */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#191c1e] transition hover:bg-[#f2f4f7]"
            >
              <MapPin size={18} className="text-[#737782]" />
              <span>{location}</span>
              <ChevronDown
                size={16}
                className="text-[#737782]"
              />
            </button>

            <button
              type="button"
              className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#191c1e] transition hover:bg-[#f2f4f7]"
            >
              <span className="text-[#737782]">⌂</span>

              <span>{propertyType}</span>

              <ChevronDown
                size={16}
                className="text-[#737782]"
              />
            </button>

            <button
              type="button"
              className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#191c1e] transition hover:bg-[#f2f4f7]"
            >
              <span className="text-[#737782]">₤</span>

              <span>{priceRange}</span>

              <ChevronDown
                size={16}
                className="text-[#737782]"
              />
            </button>

            <div className="mx-1 h-8 w-px bg-[#c2c6d2]" />

            <button
              type="button"
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
            >
              <SlidersHorizontal size={18} />
              Advanced Filters
            </button>
          </div>

          {/* Existing reusable filter logic */}
          <div className="hidden">
            <SearchFilters
              location={location}
              propertyType={propertyType}
              priceRange={priceRange}
              onLocationChange={setLocation}
              onPropertyTypeChange={setPropertyType}
              onPriceRangeChange={setPriceRange}
            />
          </div>
        </section>

        {/* Results Header */}
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="mb-1 text-[32px] font-bold tracking-tight text-[#191c1e]">
              Search Results
            </h1>

            <p className="text-base text-[#424751]">
              Showing {results.length} matches across Properties,
              InvestmentOpportunitiess, and Vault
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#e0e3e6] p-1">
            <button
              type="button"
              onClick={() => setListView(false)}
              className={`rounded-md p-2 transition ${
                !listView
                  ? "bg-white text-[#00366c] shadow-sm"
                  : "text-[#424751] hover:bg-white/60"
              }`}
              aria-label="Grid view"
            >
              <Grid2X2 size={18} />
            </button>

            <button
              type="button"
              onClick={() => setListView(true)}
              className={`rounded-md p-2 transition ${
                listView
                  ? "bg-white text-[#00366c] shadow-sm"
                  : "text-[#424751] hover:bg-white/60"
              }`}
              aria-label="List view"
            >
              <List size={18} />
            </button>
          </div>
        </div>

        {/* Empty State */}
        {results.length === 0 ? (
          <div className="rounded-2xl border border-[#e2e8f0] bg-white px-6 py-20 text-center">
            <SearchIcon
              size={44}
              className="mx-auto text-[#c2c6d2]"
            />

            <h2 className="mt-5 text-xl font-bold text-[#191c1e]">
              No results found
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#737782]">
              Try a different search term or adjust your filters to
              find properties, investments, or documents.
            </p>
          </div>
        ) : listView ? (
          /* List View */
          <div className="space-y-4">
            {properties.map((result) => (
              <PropertyResultCard
                key={result.id}
                property={result}
                featured={false}
              />
            ))}

            {investments.map((result) => (
              <InvestmentOpportunitiesResultCard
                key={result.id}
                investment={result}
              />
            ))}

            {documents.map((result) => (
              <DocumentResultCard
                key={result.id}
                document={result}
              />
            ))}
          </div>
        ) : (
          /* Grid / Bento View */
          <div className="grid grid-cols-12 gap-6">
            {/* Featured Property */}
            {properties.length > 0 && (
              <div className="col-span-8">
                <PropertyResultCard
                  property={properties[0]}
                  featured
                />
              </div>
            )}

            {/* Featured InvestmentOpportunities */}
            {investments.length > 0 && (
              <div className="col-span-4">
                <InvestmentOpportunitiesResultCard
                  investment={investments[0]}
                />
              </div>
            )}

            {/* Remaining Properties */}
            {properties.slice(1).map((result) => (
              <div
                key={result.id}
                className="col-span-4"
              >
                <PropertyResultCard
                  property={result}
                  featured={false}
                />
              </div>
            ))}

            {/* Remaining InvestmentOpportunitiess */}
            {investments.slice(1).map((result) => (
              <div
                key={result.id}
                className="col-span-4"
              >
                <InvestmentOpportunitiesResultCard
                  investment={result}
                />
              </div>
            ))}

            {/* Documents */}
            {documents.map((result) => (
              <div
                key={result.id}
                className="col-span-4"
              >
                <DocumentResultCard document={result} />
              </div>
            ))}

            {/* Exclusive Opportunity */}
            <div className="col-span-12 overflow-hidden rounded-[20px] bg-[#00366c] p-8 text-white">
              <div className="flex items-center justify-between gap-10">
                <div className="max-w-2xl">
                  <span className="mb-4 inline-flex rounded-full bg-[#d4a017] px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-white">
                    Exclusive Opportunity
                  </span>

                  <h2 className="text-[30px] font-bold tracking-tight">
                    Join the Sovereign Heritage Fund
                  </h2>

                  <p className="mt-3 text-base leading-7 text-[#d5e3ff]">
                    Access institutional-grade real estate
                    opportunities focused on historical restoration
                    projects across Western Europe.
                  </p>

                  <div className="mt-6 flex gap-3">
                    <button
                      type="button"
                      className="rounded-xl bg-[#d4a017] px-6 py-3.5 text-sm font-bold text-white transition hover:brightness-110"
                    >
                      Apply for Access
                    </button>

                    <button
                      type="button"
                      className="rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      Download Prospectus
                    </button>
                  </div>
                </div>

                <div className="w-[300px] shrink-0 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#d5e3ff]">
                      Fund Performance (YTD)
                    </span>

                    <span className="font-bold text-green-400">
                      +12.4%
                    </span>
                  </div>

                  <div className="mt-6 flex h-24 items-end gap-2">
                    {[45, 62, 35, 72, 51, 94].map(
                      (height, index) => (
                        <div
                          key={index}
                          className={`flex-1 rounded-t ${
                            index === 5
                              ? "bg-[#d4a017]"
                              : "bg-white/25"
                          }`}
                          style={{
                            height: `${height}%`,
                          }}
                        />
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
