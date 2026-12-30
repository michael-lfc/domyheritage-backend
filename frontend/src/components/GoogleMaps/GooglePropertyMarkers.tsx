import {
  useEffect,
  useRef,
} from "react";

export interface GooglePropertyMarker {
  id: string;
  name: string;
  location?: string;
  address?: string;
  city?: string;
  state?: string;
  type?: string;
  price?: number;
  currency?: string;
  image?: string;
  bedrooms?: number;
  bathrooms?: number;
  rating?: number;
  verified?: boolean;
  availabilityStatus?: string;
  latitude: number;
  longitude: number;
}

interface GooglePropertyMarkersProps {
  map: google.maps.Map | null;
  properties: GooglePropertyMarker[];
  onPropertyClick?: (
    property: GooglePropertyMarker,
  ) => void;
  fitBounds?: boolean;
}

const isValidCoordinate = (
  latitude: number,
  longitude: number,
) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  longitude >= -180 &&
  longitude <= 180;

const formatPrice = (
  price?: number,
  currency = "NGN",
) => {
  if (
    price === undefined ||
    !Number.isFinite(price)
  ) {
    return "";
  }

  try {
    return new Intl.NumberFormat(
      "en-NG",
      {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      },
    ).format(price);
  } catch {
    return `${currency} ${price.toLocaleString()}`;
  }
};

const escapeHtml = (
  value: unknown,
): string => {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

export default function GooglePropertyMarkers({
  map,
  properties,
  onPropertyClick,
  fitBounds = true,
}: GooglePropertyMarkersProps) {
  const markersRef =
    useRef<google.maps.Marker[]>([]);

  const infoWindowRef =
    useRef<google.maps.InfoWindow | null>(
      null,
    );

  useEffect(() => {
    if (!map) {
      return;
    }

    markersRef.current.forEach(
      (marker) => {
        marker.setMap(null);
      },
    );

    markersRef.current = [];

    const validProperties =
      properties.filter((property) =>
        isValidCoordinate(
          property.latitude,
          property.longitude,
        ),
      );

    if (validProperties.length === 0) {
      return;
    }

    const infoWindow =
      infoWindowRef.current ||
      new google.maps.InfoWindow();

    infoWindowRef.current =
      infoWindow;

    const bounds =
      new google.maps.LatLngBounds();

    validProperties.forEach(
      (property) => {
        const position = {
          lat: property.latitude,
          lng: property.longitude,
        };

        const marker =
          new google.maps.Marker({
            map,
            position,
            title: property.name,
            animation:
              google.maps.Animation.DROP,
          });

        marker.addListener(
          "click",
          () => {
            const image =
              property.image
                ? `
                  <img
                    src="${escapeHtml(
                      property.image,
                    )}"
                    alt="${escapeHtml(
                      property.name,
                    )}"
                    style="
                      width:100%;
                      height:140px;
                      object-fit:cover;
                      border-radius:12px 12px 0 0;
                    "
                  />
                `
                : "";

            const price =
              formatPrice(
                property.price,
                property.currency,
              );

            const propertyLocation =
              [
                property.address,
                property.city,
                property.state,
                property.location,
              ]
                .filter(Boolean)
                .join(", ");

            infoWindow.setContent(`
              <div style="
                width:280px;
                overflow:hidden;
                font-family:Inter,Arial,sans-serif;
              ">
                ${image}

                <div style="padding:12px">
                  <div style="
                    font-size:16px;
                    font-weight:700;
                    color:#00366c;
                    margin-bottom:5px;
                  ">
                    ${escapeHtml(
                      property.name,
                    )}
                  </div>

                  ${
                    propertyLocation
                      ? `
                        <div style="
                          font-size:12px;
                          color:#64748b;
                          margin-bottom:7px;
                        ">
                          ${escapeHtml(
                            propertyLocation,
                          )}
                        </div>
                      `
                      : ""
                  }

                  ${
                    price
                      ? `
                        <div style="
                          font-size:15px;
                          font-weight:700;
                          color:#111827;
                          margin-bottom:7px;
                        ">
                          ${escapeHtml(
                            price,
                          )}
                        </div>
                      `
                      : ""
                  }

                  ${
                    property.type
                      ? `
                        <span style="
                          display:inline-block;
                          padding:4px 8px;
                          border-radius:999px;
                          background:#eff6ff;
                          color:#00366c;
                          font-size:11px;
                          font-weight:600;
                        ">
                          ${escapeHtml(
                            property.type,
                          )}
                        </span>
                      `
                      : ""
                  }
                </div>
              </div>
            `);

            infoWindow.open({
              map,
              anchor: marker,
            });

            onPropertyClick?.(
              property,
            );
          },
        );

        markersRef.current.push(
          marker,
        );

        bounds.extend(position);
      },
    );

    if (
      fitBounds &&
      validProperties.length > 0
    ) {
      map.fitBounds(bounds);

      if (
        validProperties.length === 1
      ) {
        map.setZoom(14);
      }
    }

    return () => {
      markersRef.current.forEach(
        (marker) => {
          marker.setMap(null);
        },
      );

      markersRef.current = [];

      infoWindow.close();
    };
  }, [
    map,
    properties,
    onPropertyClick,
    fitBounds,
  ]);

  return null;
}
