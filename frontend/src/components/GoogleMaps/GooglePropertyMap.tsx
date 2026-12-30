import {
  useCallback,
  useEffect,
  useState,
} from "react";

import GoogleMap from "./GoogleMap";

import GooglePropertyMarkers, {
  type GooglePropertyMarker,
} from "./GooglePropertyMarkers";

import GoogleUserLocation from "./GoogleUserLocation";

import type {
  UserLocation,
} from "../../services/google/googleLocation";

import {
  geocodePropertyAddresses,
  normalizeGeocodingAddress,
} from "../../services/google/googleGeocoding";

export interface GooglePropertyMapProperty
  extends Omit<
    GooglePropertyMarker,
    "latitude" | "longitude"
  > {
  latitude?: number | string | null;
  longitude?: number | string | null;
}

interface GooglePropertyMapProps {
  properties: GooglePropertyMapProperty[];
  userLocation?: UserLocation | null;
  locationLoading?: boolean;
  locationError?: string;
  onRequestLocation?: () => void | Promise<void>;
  onPropertyClick?: (
    property: GooglePropertyMapProperty,
  ) => void;
  className?: string;
}

const DEFAULT_CENTER = {
  lat: 6.5244,
  lng: 3.3792,
};

const parseCoordinate = (
  value:
    | number
    | string
    | null
    | undefined,
): number | undefined => {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return undefined;
  }

  const parsed =
    typeof value === "number"
      ? value
      : Number.parseFloat(
          String(value),
        );

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
};

const getCoordinates = (
  property: GooglePropertyMapProperty,
) => {
  const latitude =
    parseCoordinate(
      property.latitude,
    );

  const longitude =
    parseCoordinate(
      property.longitude,
    );

  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return undefined;
  }

  return {
    latitude,
    longitude,
  };
};

const getPropertyAddress = (
  property: GooglePropertyMapProperty,
): string =>
  [
    property.address,
    property.city,
    property.state,
    property.location,
    "Nigeria",
  ]
    .filter(
      (value) =>
        typeof value === "string" &&
        value.trim().length > 0,
    )
    .join(", ");

export default function GooglePropertyMap({
  properties,
  userLocation = null,
  locationLoading = false,
  locationError = "",
  onRequestLocation,
  onPropertyClick,
  className = "",
}: GooglePropertyMapProps) {
  const [map, setMap] =
    useState<google.maps.Map | null>(
      null,
    );

  const [
    locatedProperties,
    setLocatedProperties,
  ] = useState<
    GooglePropertyMarker[]
  >([]);

  const [geocoding, setGeocoding] =
    useState(false);

  const handleMapReady = useCallback(
    (readyMap: google.maps.Map) => {
      setMap(readyMap);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    const resolveProperties =
      async () => {
        const immediatelyLocated =
          properties
            .map((property) => {
              const coordinates =
                getCoordinates(
                  property,
                );

              if (!coordinates) {
                return null;
              }

              return {
                ...property,
                id: String(
                  property.id,
                ),
                latitude:
                  coordinates.latitude,
                longitude:
                  coordinates.longitude,
              } as GooglePropertyMarker;
            })
            .filter(
              (
                property,
              ): property is GooglePropertyMarker =>
                property !== null,
            );

        setLocatedProperties(
          immediatelyLocated,
        );

        const propertiesNeedingGeocoding =
          properties.filter(
            (property) =>
              !getCoordinates(
                property,
              ) &&
              Boolean(
                getPropertyAddress(
                  property,
                ),
              ),
          );

        if (
          propertiesNeedingGeocoding.length ===
          0
        ) {
          setGeocoding(false);
          return;
        }

        setGeocoding(true);

        try {
          const addresses =
            propertiesNeedingGeocoding.map(
              getPropertyAddress,
            );

          const geocoded =
            await geocodePropertyAddresses(
              addresses,
            );

          if (cancelled) {
            return;
          }

          const geocodedProperties =
            propertiesNeedingGeocoding
              .map((property) => {
                const address =
                  getPropertyAddress(
                    property,
                  );

                const normalizedAddress =
                  normalizeGeocodingAddress(
                    address,
                  );

                const result =
                  geocoded.get(normalizedAddress);

                if (!result) {
                  return null;
                }

                return {
                  ...property,
                  id: String(
                    property.id,
                  ),
                  latitude:
                    result.latitude,
                  longitude:
                    result.longitude,
                } as GooglePropertyMarker;
              })
              .filter(
                (
                  property,
                ): property is GooglePropertyMarker =>
                  property !== null,
              );

          setLocatedProperties(
            (current) => {
              const currentIds =
                new Set(
                  current.map(
                    (property) =>
                      property.id,
                  ),
                );

              const newProperties =
                geocodedProperties.filter(
                  (property) =>
                    !currentIds.has(
                      property.id,
                    ),
                );

              return [
                ...current,
                ...newProperties,
              ];
            },
          );
        } catch (error) {
          console.error(
            "Property map geocoding failed:",
            error,
          );
        } finally {
          if (!cancelled) {
            setGeocoding(false);
          }
        }
      };

    void resolveProperties();

    return () => {
      cancelled = true;
    };
  }, [properties]);

  const center =
    userLocation
      ? {
          lat: Number(
            userLocation.latitude,
          ),
          lng: Number(
            userLocation.longitude,
          ),
        }
      : locatedProperties[0]
        ? {
            lat: locatedProperties[0]
              .latitude,
            lng: locatedProperties[0]
              .longitude,
          }
        : DEFAULT_CENTER;

  const handlePropertyClick =
    useCallback(
      (
        property: GooglePropertyMarker,
      ) => {
        const original =
          properties.find(
            (item) =>
              String(item.id) ===
              String(property.id),
          );

        if (original) {
          onPropertyClick?.(
            original,
          );
        }
      },
      [
        properties,
        onPropertyClick,
      ],
    );

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ${className}`}
    >
      <GoogleMap
        center={center}
        zoom={11}
        className="min-h-[420px]"
        onMapReady={handleMapReady}
      />

      <GoogleUserLocation
        map={map}
        location={userLocation}
        showAccuracyCircle
        centerOnLocation={Boolean(
          userLocation,
        )}
      />

      <GooglePropertyMarkers
        map={map}
        properties={
          locatedProperties
        }
        onPropertyClick={
          handlePropertyClick
        }
        fitBounds={
          !userLocation
        }
      />

      <div className="absolute left-4 top-4 z-10 flex max-w-xs flex-col gap-2">
        <button
          type="button"
          onClick={() =>
            void onRequestLocation?.()
          }
          disabled={
            locationLoading ||
            !onRequestLocation
          }
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-[#00366c] shadow-md transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {locationLoading
            ? "Finding you..."
            : "Use my location"}
        </button>

        {geocoding && (
          <div className="rounded-xl bg-white px-3 py-2 text-xs text-gray-600 shadow-md">
            Locating properties...
          </div>
        )}

        {!geocoding &&
          properties.length > 0 &&
          locatedProperties.length ===
            0 && (
            <div className="rounded-xl bg-white px-3 py-2 text-xs text-gray-600 shadow-md">
              Property locations are
              being prepared.
            </div>
          )}

        {locationError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 shadow-md">
            {locationError}
          </div>
        )}
      </div>

      <div className="absolute bottom-4 right-4 z-10 rounded-xl bg-white px-3 py-2 text-xs font-medium text-gray-600 shadow-md">
        {locatedProperties.length}{" "}
        {locatedProperties.length === 1
          ? "property"
          : "properties"}{" "}
        on map
      </div>
    </div>
  );
}
