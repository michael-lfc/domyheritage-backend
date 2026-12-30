import { Link } from "react-router-dom";
import type { Destination } from "../types";

interface DestinationCardProps {
  destination: Destination;
}

const DestinationCard = ({ destination }: DestinationCardProps) => {
  return (
    <Link
      to={`/search?destination=${encodeURIComponent(destination.name)}`}
      className="group relative aspect-[3/4] overflow-hidden rounded-[20px]"
    >
      <img
        src={destination.image}
        alt={destination.name}
        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-[#00366c]/90 via-[#00366c]/20 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
        <h3 className="text-xl font-semibold text-white md:text-2xl">
          {destination.name}
        </h3>

        <p className="mt-1 text-xs font-medium text-[#d5e3ff]">
          {destination.properties}
        </p>
      </div>
    </Link>
  );
};

export default DestinationCard;
