import { ArrowUpRight, MapPin } from "lucide-react";
import type { PropertyApiData } from "../../../services/propertyDetailsApi";

interface PropertyLocationProps {
  property: PropertyApiData;
}

export default function PropertyLocation({
  property,
}: PropertyLocationProps) {
  const address = [
    property.address,
    property.city,
    property.state,
    property.country,
  ]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");

  const mapsUrl = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : null;

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-xl font-bold text-[#00366c]">Location</h2>
        <p className="mt-1 text-sm text-slate-500">
          {address || "The property's location has not been provided."}
        </p>
      </div>

      <div className="flex min-h-36 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
          <MapPin size={25} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#00366c]">
            Property address
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {address || "Address unavailable"}
          </p>
        </div>

        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
          >
            <span className="hidden sm:inline">Directions</span>
            <ArrowUpRight size={17} />
          </a>
        )}
      </div>
    </section>
  );
}
