import type { TrendingLocation } from "../types";

interface Props {
  location: TrendingLocation;
}

export default function TrendingLocationCard({ location }: Props) {
  const sizeClasses = {
    large: "col-span-2 row-span-2 min-h-[300px] md:min-h-[400px]",
    medium: "min-h-[145px] md:min-h-[192px]",
    wide: "col-span-2 min-h-[145px] md:min-h-[192px]",
  };

  return (
    <button
      type="button"
      className={`group relative overflow-hidden rounded-[20px] text-left ${sizeClasses[location.size]}`}
    >
      <img
        src={location.image}
        alt={location.name}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-[#00366c]/85 via-[#00366c]/15 to-transparent" />

      <div className="absolute bottom-5 left-5">
        <h3
          className={
            location.size === "large"
              ? "text-xl font-semibold text-white md:text-2xl"
              : "text-sm font-semibold text-white md:text-base"
          }
        >
          {location.name}
        </h3>

        {location.properties && (
          <p className="mt-1 text-xs font-medium text-[#d5e3ff]">
            {location.properties}
          </p>
        )}
      </div>
    </button>
  );
}
