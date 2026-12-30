import {
  CarFront,
  Dumbbell,
  Home,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Waves,
  Wifi,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  PropertyAmenityApi,
  PropertyApiData,
} from "../../../services/propertyDetailsApi";

interface PropertyAmenitiesProps {
  amenities: PropertyAmenityApi[];
  property?: PropertyApiData;
}

const amenityIcons: Record<string, LucideIcon> = {
  home: Home,
  parking: CarFront,
  security: ShieldCheck,
  gym: Dumbbell,
  fitness: Dumbbell,
  pool: Waves,
  swimming: Waves,
  wifi: Wifi,
  internet: Wifi,
  smart: Smartphone,
  lock: LockKeyhole,
};

function resolveIcon(value?: string): LucideIcon {
  const key = (value || "home").toLowerCase();
  return amenityIcons[key] || Home;
}

export default function PropertyAmenities({
  amenities,
  property,
}: PropertyAmenitiesProps) {
  const items = [
    ...amenities.map((amenity) => ({
      key: amenity.id || `${amenity.name || amenity.label}-${amenity.icon}`,
      label: amenity.label || amenity.name || "Amenity",
      icon: resolveIcon(amenity.icon),
    })),
    ...(property?.interior_features || []).map((feature, index) => ({
      key: `interior-${index}-${feature}`,
      label: feature,
      icon: Home,
    })),
  ].filter((item) => item.label.trim().length > 0);

  return (
    <section>
      <h2 className="mb-4 text-xl font-bold text-[#00366c]">
        Amenities and Features
      </h2>

      {items.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map(({ key, label, icon: Icon }) => (
            <div
              key={key}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                <Icon size={18} />
              </span>
              <span className="text-sm font-medium text-slate-700">
                {label}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          No amenities or interior features have been listed for this property.
        </p>
      )}
    </section>
  );
}
