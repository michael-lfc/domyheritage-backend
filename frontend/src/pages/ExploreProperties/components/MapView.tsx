import type { Property } from "../types";

interface MapViewProps {
  properties: Property[];
}

const pinPositions = [
  { top: "25%", left: "30%" },
  { top: "48%", left: "51%" },
  { top: "35%", left: "72%" },
  { top: "65%", left: "37%" },
];

export default function MapView({ properties }: MapViewProps) {
  return (
    <div className="relative h-[600px] w-full overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-[#eceef1]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] bg-[size:50px_50px]" />

      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center">
          <span className="material-symbols-outlined text-5xl text-[#00366c]">
            map
          </span>
          <p className="mt-2 text-2xl font-semibold text-[#00366c]">
            Interactive Map View
          </p>
          <p className="mt-1 text-[#424751]">
            Explore available heritage properties
          </p>
        </div>
      </div>

      {properties.slice(0, 4).map((property, index) => {
        const position = pinPositions[index];

        return (
          <button
            key={property.id}
            type="button"
            className="absolute -translate-x-1/2 transition-transform hover:scale-110"
            style={{
              top: position.top,
              left: position.left,
            }}
          >
            <div className="rounded-full bg-[#00366c] px-3 py-1 text-xs font-semibold text-white shadow-lg">
              {property.price}
            </div>
            <div className="mx-auto h-2 w-2 rounded-full bg-[#00366c] ring-2 ring-white" />
          </button>
        );
      })}
    </div>
  );
}
