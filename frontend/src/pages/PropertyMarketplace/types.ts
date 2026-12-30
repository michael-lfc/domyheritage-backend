export type MarketplaceCategory =
  | "buy"
  | "rent"
  | "land"
  | "commercial";

export interface FeaturedProperty {
  id: string;
  name: string;
  price: string;
  location: string;
  image: string;
  beds?: number;
  baths?: number;
  area: string;
  verified?: boolean;
  feature?: string;
}

export interface TrendingLocation {
  id: string;
  name: string;
  properties?: string;
  image: string;
  size: "large" | "medium" | "wide";
}

export interface RecommendedProperty {
  id: string;
  name: string;
  price: string;
  location: string;
  image: string;
  beds: number;
  baths: number;
  status: string;
  statusTone: "primary" | "secondary";
  description: string;
}
