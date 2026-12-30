import type { ReactNode } from "react";
export interface GoogleMapCoordinates {
  lat: number;
  lng: number;
}

export interface GoogleMapUserLocation {
  latitude: number;
  longitude: number;
}

export interface GoogleMapItem {
  id: string;
  title: string;

  coordinates?: GoogleMapCoordinates | null;

  address?: string;
  location?: string;

  image?: string;
  price?: number | string;
  currency?: string;

  type?: string;
  bedrooms?: number;
  bathrooms?: number;

  rating?: number;
  verified?: boolean;

  /**
   * Optional URL used by the default property info window.
   */
  detailsUrl?: string;

  /**
   * Optional attribution displayed inside
   * the marker information window.
   */
  attribution?: string;

  /**
   * Allows pages to attach arbitrary data
   * without changing the reusable map.
   */
  metadata?: Record<string, unknown>;
}

export interface GoogleMapProps {
  items?: GoogleMapItem[];

  center?: {
    lat: number;
    lng: number;
  };

  zoom?: number;

  onMapReady?: (map: google.maps.Map) => void;

  onClick?: (event: google.maps.MapMouseEvent) => void;

  children?: ReactNode;

  userLocation?: GoogleMapUserLocation | null;
  locationLoading?: boolean;
  locationError?: string;

  onRequestLocation?: () => void | Promise<void>;

  /**
   * Initial map center when there is no user location
   * and no item with coordinates.
   */
  defaultCenter?: GoogleMapCoordinates;

  /**
   * Initial map zoom.
   */
  defaultZoom?: number;

  /**
   * Whether nearby Google Places controls are displayed.
   */
  enableNearbyPlaces?: boolean;

  /**
   * Default nearby Places search keyword.
   */
  nearbyKeyword?: string;

  /**
   * Whether the map automatically searches nearby places
   * when initialized.
   */
  searchNearbyOnLoad?: boolean;

  /**
   * Whether the map automatically requests browser
   * location when initialized.
   */
  requestBrowserLocationOnLoad?: boolean;

  /**
   * Default nearby Places radius in meters.
   */
  defaultRadius?: number;

  /**
   * Optional heading displayed above the map.
   */
  title?: string;

  /**
   * Optional description displayed above the map.
   */
  description?: string;

  /**
   * Optional custom marker/info-window renderer.
   *
   * The returned value must be safe HTML.
   * If omitted, the reusable property-style renderer
   * is used.
   */
  renderItemInfoWindow?: (
    item: GoogleMapItem
  ) => string;

  /**
   * Called when a backend/map item marker is clicked.
   */
  onItemClick?: (
    item: GoogleMapItem
  ) => void;

  /**
   * Called after Google Places results are loaded.
   */
  onNearbyPlacesLoaded?: (
    places: unknown[]
  ) => void;

  /**
   * Map height.
   */
  heightClassName?: string;

  /**
   * Hide the complete control/header area.
   */
  hideHeader?: boolean;

  /**
   * Hide nearby-place search controls.
   */
  hideNearbyControls?: boolean;

  /**
   * Hide map statistics.
   */
  hideStatistics?: boolean;

  /**
   * Hide "Properties" center button.
   */
  hideCenterItemsButton?: boolean;

  /**
   * Optional className for the outer section.
   */
  className?: string;
}
