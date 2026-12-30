import type { PropertyApiData } from "../../../services/propertyDetailsApi";

/**
 * Converts the backend property response into values
 * that can be displayed by the Property Details UI.
 */
export function mapPropertyDetails(
  property: PropertyApiData,
) {
  const currency = property.currency || "";

  return {
    ...property,

    displayName:
      property.property_title || "Property",

    displayType:
      property.property_type || property.property_category || "Property",

    displayLocation: [
      property.address,
      property.city,
      property.state,
      property.country,
    ]
      .filter(Boolean)
      .join(", "),

    displayPrice: `${currency} ${property.price}`.trim(),

    displayDescription:
      property.property_description || "No description available.",

    displayImages: (property.images || []).map(
      (image, index) => ({
        src:
          image.url ||
          image.src ||
          image.image_url ||
          "",
        alt:
          image.alt ||
          `${property.property_title || "Property"} image ${index + 1}`,
      }),
    ),

    displayAmenities: (property.amenities || []).map(
      (amenity) => ({
        icon: amenity.icon || "home",
        label:
          amenity.label ||
          amenity.name ||
          "Amenity",
      }),
    ),

    displayFeatures:
      property.interior_features || [],
  };
}
