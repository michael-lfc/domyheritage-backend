import { api } from "./api";

export type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
  public_id?: string;
  [key: string]: unknown;
};

export type PropertyAmenity = {
  id?: string;
  name?: string;
  title?: string;
  [key: string]: unknown;
};

export type PropertyUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  [key: string]: unknown;
};

export type PropertyDetailsData = {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bedrooms: number | null;
  bathrooms: number | null;
  parking_spaces: number | null;
  property_description: string;
  interior_features: string[];
  images: PropertyImage[];
  amenities: PropertyAmenity[];
  reviews: unknown[];
  avg_rating: number;
  view_count: number;
  status: string;
  availability_status: string;
  is_verified: boolean;
  user: PropertyUser | null;
  created_at: string;
};

export type PropertyDetailsResponse = {
  success: boolean;
  data: PropertyDetailsData;
};

export type FavoriteResponse = {
  is_favorite: boolean;
};

export type UpdateFavoriteResponse = {
  message: string;
};

export type InvestmentDetails = {
  id: string;
  property_title: string;
  total_shares: number;
  price_per_share: string;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
};

export type InvestmentDetailsResponse = {
  success: boolean;
  data: InvestmentDetails;
};

export const fetchPropertyDetails = async (
  propertyId: string,
): Promise<PropertyDetailsData> => {
  const response = await api<PropertyDetailsResponse>(
    `/property/${encodeURIComponent(propertyId)}`,
  );

  return response.data;
};

export const fetchPropertyFavorite = async (
  propertyId: string,
): Promise<FavoriteResponse> => {
  return api<FavoriteResponse>(
    `/favorite/${encodeURIComponent(propertyId)}`,
  );
};

export const updatePropertyFavorite = async ({
  property_id,
  is_favorite,
}: {
  property_id: string;
  is_favorite: boolean;
}): Promise<UpdateFavoriteResponse> => {
  return api<UpdateFavoriteResponse>("/favorite/add", {
    method: "POST",
    body: JSON.stringify({
      property_id,
      is_favorite,
    }),
  });
};

export const fetchPropertyInvestmentDetails = async (
  propertyId: string,
): Promise<InvestmentDetails> => {
  const response = await api<InvestmentDetailsResponse>(
    `/investment/property/${encodeURIComponent(propertyId)}`,
  );

  return response.data;
};
