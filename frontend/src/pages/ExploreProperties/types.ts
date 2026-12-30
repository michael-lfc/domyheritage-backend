export interface PropertyImage {
  id: string;
  image_url?: string;
  url?: string;
  is_primary: boolean;
}

export interface PropertyUser {
  id: string;
  first_name: string;
  last_name: string;
}

export interface Property {
  id: string;
  title: string;
  price: string;
  location: string;
  image: string;
  beds: number;
  baths: number;
  sqft: string;
  category: string;
  verified: boolean;

  currency?: string;
  propertyType?: string;
  propertyCategory?: string;
  city?: string;
  state?: string;
  address?: string;
  availabilityStatus?: string;
  viewCount?: number;
  avgRating?: number;
  images?: PropertyImage[];
  user?: PropertyUser;
  createdAt?: string;
  latitude?: number;
  longitude?: number;
}

export type PropertyView = "grid" | "map";

export type PropertyFilter =
  | "Price"
  | "Beds"
  | "Baths"
  | "Property Type"
  | "Verified Only";

export interface ApiProperty {
  latitude?: number | string | null;
  longitude?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  location_latitude?: number | string | null;
  location_longitude?: number | string | null;
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  bedrooms: number;
  bathrooms: number;
  is_verified: boolean;
  availability_status: string;
  view_count: number;
  avg_rating: number;
  images: PropertyImage[];
  user: PropertyUser;
  created_at: string;
}

export interface ApprovedPropertyMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface ApprovedPropertyData {
  data: ApiProperty[];
  meta: ApprovedPropertyMeta;
}

export interface ApprovedPropertyApiResponse {
  success: boolean;
  data: ApprovedPropertyData;
}

export interface FavoriteProperty {
  id: string;
  user_id: string;
  property_id: string;
  created_at: string;
  property: {
    id: string;
    property_title: string;
    city: string;
    state: string;
    property_type: string;
    price: string;
    availability_status: string;
    images: PropertyImage[];
  };
}

export interface FavoriteApiResponse {
  data: FavoriteProperty[];
  meta: ApprovedPropertyMeta;
}

export interface PropertyQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  order?: "asc" | "desc";
  city?: string;
  state?: string;
  category?: "buy" | "lease" | "rent" | "shortlet" | "invest";
  property_type?: string;
  min_price?: number;
  max_price?: number;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  userId?: string;
  sort?: "price_asc" | "price_desc" | "newest" | "oldest";
}
