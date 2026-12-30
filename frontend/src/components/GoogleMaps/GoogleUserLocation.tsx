import {
  useEffect,
  useRef,
} from "react";

import type {
  UserLocation,
} from "../../services/google/googleLocation";

interface GoogleUserLocationProps {
  map: google.maps.Map | null;
  location: UserLocation | null;
  showAccuracyCircle?: boolean;
  centerOnLocation?: boolean;
}

export default function GoogleUserLocation({
  map,
  location,
  showAccuracyCircle = true,
  centerOnLocation = true,
}: GoogleUserLocationProps) {
  const markerRef =
    useRef<google.maps.Marker | null>(null);

  const circleRef =
    useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map) {
      return;
    }

    if (!location) {
      markerRef.current?.setMap(null);
      circleRef.current?.setMap(null);

      markerRef.current = null;
      circleRef.current = null;

      return;
    }

    const latitude = Number(
      location.latitude,
    );

    const longitude = Number(
      location.longitude,
    );

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return;
    }

    const position = {
      lat: latitude,
      lng: longitude,
    };

    if (!markerRef.current) {
      markerRef.current =
        new google.maps.Marker({
          map,
          position,
          title: "Your current location",
          zIndex: 1000,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: "#2563eb",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 3,
          },
        });
    } else {
      markerRef.current.setPosition(position);
      markerRef.current.setMap(map);
    }

    if (showAccuracyCircle) {
      const accuracy =
        Number(location.accuracy);

      const radius =
        Number.isFinite(accuracy) &&
        accuracy > 0
          ? accuracy
          : 100;

      if (!circleRef.current) {
        circleRef.current =
          new google.maps.Circle({
            map,
            center: position,
            radius,
            fillColor: "#2563eb",
            fillOpacity: 0.12,
            strokeColor: "#2563eb",
            strokeOpacity: 0.35,
            strokeWeight: 1,
            clickable: false,
            zIndex: 999,
          });
      } else {
        circleRef.current.setCenter(
          position,
        );

        circleRef.current.setRadius(
          radius,
        );

        circleRef.current.setMap(map);
      }
    } else {
      circleRef.current?.setMap(null);
    }

    if (centerOnLocation) {
      map.panTo(position);
    }
  }, [
    map,
    location,
    showAccuracyCircle,
    centerOnLocation,
  ]);

  useEffect(() => {
    return () => {
      markerRef.current?.setMap(null);
      circleRef.current?.setMap(null);

      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  return null;
}
