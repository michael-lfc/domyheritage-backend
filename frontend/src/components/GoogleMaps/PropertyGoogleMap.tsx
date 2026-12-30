import GoogleMap from "./GoogleMap";
import {
  propertiesToGoogleMapItems,
  type PropertyMapSource,
} from "./propertyMapAdapter";

import type {
  GoogleMapProps,
} from "./types";

type PropertyGoogleMapProps = Omit<
  GoogleMapProps,
  "items"
> & {
  properties: PropertyMapSource[];
};

export default function PropertyGoogleMap({
  properties,
  ...mapProps
}: PropertyGoogleMapProps) {
  return (
    <GoogleMap
      {...mapProps}
      items={propertiesToGoogleMapItems(
        properties,
      )}
    />
  );
}
