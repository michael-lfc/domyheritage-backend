import {
  Bath,
  BedDouble,
  Building2,
  CarFront,
  Maximize,
} from "lucide-react";
import type { PropertyApiData } from "../../../services/propertyDetailsApi";

interface PropertySpecsProps {
  property: PropertyApiData;
}

export default function PropertySpecs({ property }: PropertySpecsProps) {
  const specs = [
    {
      icon: BedDouble,
      value: property.bedrooms,
      label: "Bedrooms",
    },
    {
      icon: Bath,
      value: property.bathrooms,
      label: "Bathrooms",
    },
    {
      icon: CarFront,
      value: property.parking_spaces,
      label: "Parking spaces",
    },
    {
      icon: Maximize,
      value: property.square_feet ?? property.area ?? property.size,
      label: property.square_feet != null ? "Sq Ft" : "Property size",
    },
  ].filter(({ value }) => value !== undefined && value !== null && value !== "");

  return (
    <section aria-label="Property specifications">
      {specs.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {specs.map(({ icon: Icon, value, label }) => (
            <div
              key={label}
              className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-5 text-center"
            >
              <Icon className="mb-2 text-[#00366c]" size={23} />
              <span className="text-2xl font-bold text-[#00366c]">
                {value}
              </span>
              <span className="mt-1 text-xs font-medium text-slate-500">
                {label}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Additional property specifications have not been provided.
        </div>
      )}

      {property.floor != null && property.floor !== "" && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <Building2 className="text-[#00366c]" size={20} />
          <span className="text-sm text-slate-600">
            Floor: <strong className="text-[#00366c]">{property.floor}</strong>
          </span>
        </div>
      )}
    </section>
  );
}
