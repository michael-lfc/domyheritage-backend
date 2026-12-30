import { api } from "./api";

export interface PropertyImageApi {
  id?: string;
  url?: string;
  src?: string;
  image_url?: string;
  alt?: string;
  is_primary?: boolean;
}

export interface PropertyAmenityApi {
  id?: string;
  icon?: string;
  label?: string;
  name?: string;
}

export interface PropertyReviewApi {
  id: string;
  rating: number;
  comment?: string;
  created_at?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
}

export interface PropertyApiData {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  parking_spaces?: number | null;
  area?: number | string;
  square_feet?: number | string;
  size?: number | string;
  floor?: number | string;
  property_description?: string;
  interior_features?: string[];
  images?: PropertyImageApi[];
  amenities?: PropertyAmenityApi[];
  reviews?: PropertyReviewApi[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
}

export interface InvestmentOpportunitiesDetails {
  available_shares?: number;
  total_shares?: number;
  percentage_sold?: number;
  rental_yield?: number | string;
  maintenance_fee?: number | string;
  heritage_points?: number | string;
}

interface ApiEnvelope {
  success?: boolean;
  message?: string;
  data?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapResponse<T>(response: unknown): T {
  let current: unknown = response;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!isRecord(current)) break;

    if (
      typeof current.id === "string" &&
      typeof current.property_title === "string"
    ) {
      return current as T;
    }

    if (!("data" in current)) break;
    current = current.data;
  }

  if (
    isRecord(current) &&
    typeof current.id === "string" &&
    typeof current.property_title === "string"
  ) {
    return current as T;
  }

  throw new Error("The API response did not contain valid property details.");
}

export async function fetchPropertyDetails(
  propertyId: string,
): Promise<{ data: PropertyApiData }> {
  if (!propertyId.trim()) {
    throw new Error("A property ID is required.");
  }

  const response = await api<unknown>(
    `/property/${encodeURIComponent(propertyId)}`,
    { method: "GET" },
  );

  return { data: unwrapResponse<PropertyApiData>(response) };
}

/**
 * Favorites and investment-opportunity endpoints are not included
 * in the supplied API contract. Do not call undocumented endpoints.
 * Reviews and ratings are supplied by GET /property/:id.
 */
export function getPropertyReviews(
  property: PropertyApiData,
): PropertyReviewApi[] {
  return Array.isArray(property.reviews) ? property.reviews : [];
}

export function getPropertyRating(property: PropertyApiData): number {
  const rating = Number(property.avg_rating ?? 0);
  return Number.isFinite(rating) ? rating : 0;
}

export function getPropertyReviewCount(property: PropertyApiData): number {
  return getPropertyReviews(property).length;
}

export type { ApiEnvelope };
