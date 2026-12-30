import type { Destination } from "../types";
import DestinationCard from "./DestinationCard";

interface PopularDestinationsProps {
  destinations: Destination[];
}

const PopularDestinations = ({
  destinations,
}: PopularDestinationsProps) => {
  return (
    <section className="mt-16 bg-[#f2f4f7] py-12 md:mt-20 md:py-16">
      <div className="mx-auto max-w-[1280px] px-5 md:px-12">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-[#00366c] md:text-3xl">
            Popular Heritage Destinations
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#424751] md:text-base">
            Explore exceptional stays in global hubs where history meets
            modern luxury.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {destinations.map((destination) => (
            <DestinationCard
              key={destination.id}
              destination={destination}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default PopularDestinations;
