type Property = {
  id?: string;
  property_title?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  images?: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type Transaction = {
  property_id?: string;
  property?: Property;
};

type Props = {
  transaction: Transaction;
  property?: Property | null;
};

export default function PropertySummary({
  transaction,
  property,
}: Props) {
  const currentProperty = property || transaction.property;

  const primaryImage =
    currentProperty?.images?.find((image) => image.is_primary)?.url ||
    currentProperty?.images?.[0]?.url;

  const address = [
    currentProperty?.address,
    currentProperty?.city,
    currentProperty?.state,
    currentProperty?.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <section className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
      <div className="relative h-48 overflow-hidden bg-slate-200">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={currentProperty?.property_title || "Property"}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-slate-100">
            <span className="material-symbols-outlined text-5xl text-slate-400">
              home
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
      </div>

      <div className="p-5">
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#795900]">
          Property ID: {currentProperty?.id || transaction.property_id || "—"}
        </p>

        <h2 className="text-xl font-bold text-[#00366c]">
          {currentProperty?.property_title || "Property"}
        </h2>

        <p className="mt-2 text-sm leading-5 text-slate-500">
          {address || "Address unavailable"}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <span className="material-symbols-outlined text-[20px] text-[#00366c]">
              bed
            </span>

            <span className="text-xs font-semibold text-[#00366c]">
              {currentProperty?.bedrooms ?? "—"} Beds
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
            <span className="material-symbols-outlined text-[20px] text-[#00366c]">
              bathtub
            </span>

            <span className="text-xs font-semibold text-[#00366c]">
              {currentProperty?.bathrooms ?? "—"} Baths
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
