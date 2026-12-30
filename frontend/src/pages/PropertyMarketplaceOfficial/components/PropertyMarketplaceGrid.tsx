import type { MarketplaceProperty } from "../types";
import PropertyMarketplaceCard from "./PropertyMarketplaceCard";

interface PropertyMarketplaceGridProps {
  properties: MarketplaceProperty[];
  favorites: Set<string>;
  favoriteLoadingIds: Set<string>;
  onFavorite: (
    propertyId: string | number,
    currentState: boolean,
  ) => void;
}

const PropertyMarketplaceGrid = ({
  properties,
  favorites,
  favoriteLoadingIds,
  onFavorite,
}: PropertyMarketplaceGridProps) => {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {properties.map((property) => {
        const id = String(property.id);

        return (
          <PropertyMarketplaceCard
            key={id}
            property={property}
            isFavorite={favorites.has(id)}
            favoriteLoading={favoriteLoadingIds.has(id)}
            onFavorite={onFavorite}
          />
        );
      })}
    </div>
  );
};

export default PropertyMarketplaceGrid;
