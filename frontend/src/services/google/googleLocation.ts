export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export type GeolocationErrorCode =
  | "PERMISSION_DENIED"
  | "POSITION_UNAVAILABLE"
  | "TIMEOUT"
  | "UNSUPPORTED"
  | "UNKNOWN";

export interface UserLocationError {
  code: GeolocationErrorCode;
  message: string;
}

function mapGeolocationError(
  error: GeolocationPositionError,
): UserLocationError {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        code: "PERMISSION_DENIED",
        message:
          "Location permission was denied. Please allow location access and try again.",
      };

    case error.POSITION_UNAVAILABLE:
      return {
        code: "POSITION_UNAVAILABLE",
        message:
          "Your current location could not be determined. Please try again.",
      };

    case error.TIMEOUT:
      return {
        code: "TIMEOUT",
        message:
          "Location detection timed out. Please try again.",
      };

    default:
      return {
        code: "UNKNOWN",
        message:
          "Unable to determine your current location.",
      };
  }
}

export function getUserLocation(): Promise<UserLocation> {
  return new Promise(
    (resolve, reject) => {
      if (
        !(
          "geolocation" in
          navigator
        )
      ) {
        reject({
          code: "UNSUPPORTED",
          message:
            "Geolocation is not supported by this browser.",
        } satisfies UserLocationError);

        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude:
              position.coords.latitude,
            longitude:
              position.coords.longitude,
            accuracy:
              position.coords.accuracy,
          });
        },
        (error) => {
          reject(
            mapGeolocationError(
              error,
            ),
          );
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        },
      );
    },
  );
}

export const getCurrentUserLocation =
  getUserLocation;
