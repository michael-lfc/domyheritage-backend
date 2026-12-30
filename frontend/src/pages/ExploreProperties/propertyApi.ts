import { api } from "../../services/api";
import type {
  ApprovedPropertyApiResponse,
  FavoriteApiResponse,
  PropertyQueryParams,
} from "./types";

export async function fetchApprovedProperties(
  params: PropertyQueryParams = {},
): Promise<ApprovedPropertyApiResponse> {
  const searchParams = new URLSearchParams();

  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }

  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }

  if (params.search) {
    searchParams.set("search", params.search);
  }

  if (params.order) {
    searchParams.set("order", params.order);
  }

  if (params.city) {
    searchParams.set("city", params.city);
  }

  if (params.state) {
    searchParams.set("state", params.state);
  }

  if (params.category) {
    searchParams.set("category", params.category);
  }

  if (params.property_type) {
    searchParams.set("property_type", params.property_type);
  }

  if (params.min_price !== undefined) {
    searchParams.set("min_price", String(params.min_price));
  }

  if (params.max_price !== undefined) {
    searchParams.set("max_price", String(params.max_price));
  }

  if (params.bedrooms !== undefined) {
    searchParams.set("bedrooms", String(params.bedrooms));
  }

  if (params.bathrooms !== undefined) {
    searchParams.set("bathrooms", String(params.bathrooms));
  }

  if (params.is_verified !== undefined) {
    searchParams.set("is_verified", String(params.is_verified));
  }

  if (params.availability_status) {
    searchParams.set(
      "availability_status",
      params.availability_status,
    );
  }

  if (params.userId) {
    searchParams.set("userId", params.userId);
  }

  if (params.sort) {
    searchParams.set("sort", params.sort);
  }

  const query = searchParams.toString();

  return api<ApprovedPropertyApiResponse>(
    `/property/fetch-property${query ? `?${query}` : ""}`,
  );
}

export async function fetchFavorites(): Promise<FavoriteApiResponse> {
  return api<FavoriteApiResponse>("/favorite");
}

export async function updateFavorite(
  propertyId: string,
  isFavorite: boolean,
): Promise<{ message: string }> {
  return api<{ message: string }>("/favorite/add", {
    method: "POST",
    body: JSON.stringify({
      property_id: propertyId,
      is_favorite: isFavorite,
    }),
  });
}

export async function fetchPropertyById(propertyId: string) {
  const id = String(propertyId).trim();

  if (!id) {
    throw new Error("A property ID is required.");
  }

  return api(`/property/${encodeURIComponent(id)}`);
}
