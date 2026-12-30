import { useCallback, useState } from "react";
import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

interface UseUserLocationResult {
  location: UserLocation | null;
  loading: boolean;
  error: string;
  requestLocation: () => Promise<void>;
  clearLocation: () => void;
}

export function useUserLocation(): UseUserLocationResult {
  const [location, setLocation] =
    useState<UserLocation | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const requestLocation = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const detectedLocation =
        await getCurrentUserLocation();

      setLocation(detectedLocation);
    } catch (error) {
      const locationError = error as {
        message?: string;
      };

      setLocation(null);

      setError(
        locationError.message ||
          "Unable to determine your current location.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const clearLocation = useCallback(() => {
    setLocation(null);
    setError("");
  }, []);

  return {
    location,
    loading,
    error,
    requestLocation,
    clearLocation,
  };
}

export default useUserLocation;
