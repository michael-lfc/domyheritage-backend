import api from "../../services/api";

export interface MarketplaceImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

export interface PropertyUser {
  id?: string;
  first_name?: string;
  last_name?: string;
}

export interface Property {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: MarketplaceImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: PropertyUser;
  created_at?: string;
}

export interface FavoriteStatus {
  is_favorite: boolean;
}

export interface Favorite {
  property_id: string;
  is_favorite?: boolean;
}

export interface FetchApprovedPropertiesParams {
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
  is_verified?: string;
  availability_status?: string;
  userId?: string;
  sort?: "price_asc" | "price_desc" | "newest" | "oldest";
}

export interface ApprovedPropertiesResponse {
  success: boolean;
  data: {
    data: Property[];
    meta: {
      total: number;
      page: number;
      limit: number;
      total_pages: number;
    };
  };
}

export const fetchApprovedProperties = async (
  params: FetchApprovedPropertiesParams = {},
): Promise<ApprovedPropertiesResponse> => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();

  return api<ApprovedPropertiesResponse>(
    `/property/fetch-property${query ? `?${query}` : ""}`,
  );
};

export const fetchFavoriteStatus = async (
  propertyId: string,
): Promise<FavoriteStatus> => {
  return api<FavoriteStatus>(
    `/favorite/${encodeURIComponent(propertyId)}`,
  );
};

export const updateFavorite = async (
  propertyId: string,
  isFavorite: boolean,
): Promise<{ message: string }> => {
  return api<{ message: string }>("/favorite/add", {
    method: "POST",
    body: JSON.stringify({
      property_id: propertyId,
      is_favorite: isFavorite,
    }),
  });
};

export const fetchProperty = async (
  propertyId: string,
): Promise<Property> => {
  const response = await api<{
    success: boolean;
    data: Property;
  }>(`/property/${encodeURIComponent(propertyId)}`);

  return response.data;
};
