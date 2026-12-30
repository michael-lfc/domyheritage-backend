
interface SearchResultHeaderProps {
  count: number;
  query: string;
  listView: boolean;
  onListViewChange: (value: boolean) => void;
}

export default function SearchResultHeader({
  count,
  query,
}: SearchResultHeaderProps) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[32px]">
          Search Results
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          {query
            ? `Showing matches for "${query}"`
            : `Showing ${count} matches across Properties, Investment, and Vault`}
        </p>
      </div>

    </div>
  );
}
