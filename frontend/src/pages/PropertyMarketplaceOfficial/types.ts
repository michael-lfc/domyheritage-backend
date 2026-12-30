export interface PropertyImage {
  id?: string | number;
  image_url?: string | null;
  url?: string | null;
  image?: string | null;
  is_primary?: boolean | null;
}

export interface PropertyUser {
  id?: string | number;
  first_name?: string | null;
  last_name?: string | null;
  avatar?: string | null;
  profile_image?: string | null;
}

export interface MarketplaceProperty {
  id: string | number;
  property_title?: string | null;
  property_type?: string | null;
  property_category?: string | null;
  price?: number | string | null;
  currency?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  is_verified?: boolean | null;
  availability_status?: string | null;
  avg_rating?: number | string | null;
  images?: PropertyImage[] | null;
  user?: PropertyUser | null;
  created_at?: string | null;
}

export interface PropertyPagination {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

export interface PropertyListResponse {
  data?: MarketplaceProperty[] | {
    data?: MarketplaceProperty[];
    properties?: MarketplaceProperty[];
    items?: MarketplaceProperty[];
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
  properties?: MarketplaceProperty[];
  items?: MarketplaceProperty[];
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
  message?: string;
}

export interface MarketplaceFilters {
  city: string;
  state: string;
  category: string;
  property_type: string;
  min_price: string;
  max_price: string;
  bedrooms: string;
  bathrooms: string;
  is_verified: boolean;
  availability_status: string;
}

export type MarketplaceSort =
  | "price_asc"
  | "price_desc"
  | "newest"
  | "oldest";

export interface UserProfile {
  id?: string | number;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  avatar?: string | null;
  profile_image?: string | null;
}

export interface NotificationItem {
  id?: string | number;
  read?: boolean;
  is_read?: boolean;
}

export interface FavoriteItem {
  id?: string | number;
  property_id?: string | number;
  property?: MarketplaceProperty | null;
  is_favorite?: boolean;
}

export interface FavoriteResponse {
  data?: FavoriteItem[] | {
    data?: FavoriteItem[];
    favorites?: FavoriteItem[];
    items?: FavoriteItem[];
  };
  favorites?: FavoriteItem[];
  items?: FavoriteItem[];
}
