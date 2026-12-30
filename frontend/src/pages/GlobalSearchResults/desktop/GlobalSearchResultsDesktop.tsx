import type { FormEvent } from "react";
import {
  Grid2X2,
  List,
  Loader2,
  Map as MapIcon,
} from "lucide-react";

import PropertyResultCard from "../components/PropertyResultCard";
import InvestmentOpportunitiesResultCard from "../components/InvestmentOpportunitiesResultCard";
import SearchFilters from "../components/SearchFilters";
import SearchResultHeader from "../components/SearchResultHeader";

import GooglePropertyMap from "../../PropertySearchFilters/components/GooglePropertyMap";
import type { UserLocation } from "../../../services/google/googleLocation";

import type {
  SearchResult,
  PropertySearchResult,
  InvestmentOpportunitiesSearchResult,
} from "../types";

import type {
  GlobalSearchMapProperty,
} from "../GlobalSearchResults";

interface GlobalSearchResultsDesktopProps {
  searchInput: string;
  setSearchInput: (
    value: string,
  ) => void;
  query: string;

  location: string;
  propertyType: string;
  priceRange: string;

  listView: boolean;
  setListView: (
    value: boolean,
  ) => void;

  results: SearchResult[];
  properties: PropertySearchResult[];
  investments: InvestmentOpportunitiesSearchResult[];
  loading: boolean;
  error: string;

  handleSearch: (
    event: FormEvent,
  ) => void;

  handleLocationChange: (
    value: string,
  ) => void;

  handlePropertyTypeChange: (
    value: string,
  ) => void;

  handlePriceRangeChange: (
    value: string,
  ) => void;

  view:
    | "grid"
    | "list"
    | "map";

  setView: (
    value:
      | "grid"
      | "list"
      | "map",
  ) => void;

  mapProperties:
    GlobalSearchMapProperty[];

  userLocation:
    UserLocation | null;

  locationLoading: boolean;
  locationError: string;

  onRequestLocation: () => void;
}

export default function GlobalSearchResultsDesktop({
  searchInput,
  setSearchInput,
  location,
  propertyType,
  priceRange,
  results,
  properties,
  investments,
  loading,
  error,
  handleSearch,
  handleLocationChange,
  handlePropertyTypeChange,
  handlePriceRangeChange,
  view,
  setView,
  mapProperties,
  userLocation,
  locationLoading,
  locationError,
  onRequestLocation,
}: GlobalSearchResultsDesktopProps) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <form
          onSubmit={
            handleSearch
          }
          className="mb-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row">
            <input
              value={
                searchInput
              }
              onChange={(
                event,
              ) =>
                setSearchInput(
                  event.target
                    .value,
                )
              }
              placeholder="Search properties and investments..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-slate-400"
            />

            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Search
            </button>
          </div>
        </form>

        <div className="mb-4">
          <SearchFilters
            location={
              location
            }
            propertyType={
              propertyType
            }
            priceRange={
              priceRange
            }
            onLocationChange={
              handleLocationChange
            }
            onPropertyTypeChange={
              handlePropertyTypeChange
            }
            onPriceRangeChange={
              handlePriceRangeChange
            }
          />
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchResultHeader
            count={
              results.length
            }
            query={
              searchInput
            }
            listView={
              view === "list"
            }
            onListViewChange={(
              value,
            ) =>
              setView(
                value
                  ? "list"
                  : "grid",
              )
            }
          />

          <div className="flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() =>
                setView(
                  "grid",
                )
              }
              aria-label="Grid view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                view ===
                "grid"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <Grid2X2
                size={17}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setView(
                  "list",
                )
              }
              aria-label="List view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                view ===
                "list"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <List
                size={18}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setView(
                  "map",
                )
              }
              aria-label="Map view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                view ===
                "map"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <MapIcon
                size={18}
              />
            </button>
          </div>
        </div>

        {view === "map" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <GooglePropertyMap
              userLocation={
                userLocation
              }
              locationLoading={
                locationLoading
              }
              locationError={
                locationError
              }
              onRequestLocation={
                onRequestLocation
              }
              properties={
                mapProperties
              }
            />
          </section>
        ) : loading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2
                size={18}
                className="animate-spin"
              />
              Loading search results...
            </div>
          </div>
        ) : results.length ===
          0 ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 text-center">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                No results found
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Try changing
                your search
                or filters.
              </p>
            </div>
          </div>
        ) : view ===
          "grid" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {properties.map(
              (
                property,
              ) => (
                <PropertyResultCard
                  key={`property-${property.id}`}
                  property={
                    property
                  }
                />
              ),
            )}

            {investments.map(
              (
                investment,
              ) => (
                <InvestmentOpportunitiesResultCard
                  key={`investment-${investment.id}`}
                  investment={
                    investment
                  }
                />
              ),
            )}

          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {properties.map(
              (
                property,
              ) => (
                <PropertyResultCard
                  key={`property-${property.id}`}
                  property={
                    property
                  }
                />
              ),
            )}

            {investments.map(
              (
                investment,
              ) => (
                <InvestmentOpportunitiesResultCard
                  key={`investment-${investment.id}`}
                  investment={
                    investment
                  }
                />
              ),
            )}

          </div>
        )}
      </div>
    </main>
  );
}
