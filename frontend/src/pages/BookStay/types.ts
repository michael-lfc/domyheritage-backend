export interface Stay {
  id: string;
  name: string;
  location: string;
  guests: number;
  bedrooms: number;
  price: number;
  currency: string;
  rating: number;
  image: string;
  badge?: string;
  description?: string;
}

export interface Destination {
  id: string;
  name: string;
  properties: string;
  image: string;
}

export interface SearchSectionProps {
  destination: string;
  guests: string;
  checkIn: string;
  checkOut: string;
  onDestinationChange: (value: string) => void;
  onGuestsChange: (value: string) => void;
  onCheckInChange: (value: string) => void;
  onCheckOutChange: (value: string) => void;
}
