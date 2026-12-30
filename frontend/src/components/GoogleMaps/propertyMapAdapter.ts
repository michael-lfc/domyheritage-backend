import type {
  GoogleMapItem,
} from "./types";

export interface PropertyMapSource {
  id:
    | string
    | number;

  name?: string;
  title?: string;

  location?: string;
  address?: string;

  latitude?: number | string | null;
  longitude?: number | string | null;

  image?: string;
  price?: number | string;
  currency?: string;

  type?: string;

  bedrooms?: number | string | null;
  bathrooms?: number | string | null;

  rating?: number | string | null;

  verified?: boolean;

  detailsUrl?: string;

  attribution?: string;
}

const toNumber = (
  value:
    | number
    | string
    | null
    | undefined
) => {
  if (
    typeof value ===
    "number"
  ) {
    return Number.isFinite(
      value
    )
      ? value
      : undefined;
  }

  if (
    value ===
      null ||
    value ===
      undefined ||
    value ===
      ""
  ) {
    return undefined;
  }

  const parsed =
    Number(value);

  return Number.isFinite(
    parsed
  )
    ? parsed
    : undefined;
};

export const propertyToGoogleMapItem =
  (
    property: PropertyMapSource
  ): GoogleMapItem => {
    const latitude =
      toNumber(
        property.latitude
      );

    const longitude =
      toNumber(
        property.longitude
      );

    const bedrooms =
      toNumber(
        property.bedrooms
      );

    const bathrooms =
      toNumber(
        property.bathrooms
      );

    const rating =
      toNumber(
        property.rating
      );

    return {
      id: String(
        property.id
      ),

      title:
        property.name ||
        property.title ||
        "Property",

      location:
        property.location,

      address:
        property.address,

      image:
        property.image,

      price:
        property.price,

      currency:
        property.currency ||
        "NGN",

      type:
        property.type,

      bedrooms,

      bathrooms,

      rating,

      verified:
        Boolean(
          property.verified
        ),

      detailsUrl:
        property.detailsUrl ||
        `/property-details/${encodeURIComponent(
          String(
            property.id
          )
        )}`,

      attribution:
        property.attribution,

      coordinates:
        latitude !==
            undefined &&
          longitude !==
            undefined
          ? {
              lat:
                latitude,
              lng:
                longitude,
            }
          : null,
    };
  };

export const propertiesToGoogleMapItems =
  (
    properties: PropertyMapSource[]
  ) =>
    properties.map(
      propertyToGoogleMapItem
    );
