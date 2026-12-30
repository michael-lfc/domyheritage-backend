import api from "../../services/api";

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
  is_verified?: string;
  availability_status?: string;
  userId?: string;
  sort?: "price_asc" | "price_desc" | "newest" | "oldest";
}

export interface ApiPropertyImage {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
}

export interface ApiProperty {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string | number;
  currency: string;
  address: string;
  city: string;
  state: string;
  country?: string;
  bedrooms: number;
  bathrooms: number;
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: ApiPropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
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

export interface PropertyListMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface PropertyListResponse {
  success: boolean;
  data: {
    success?: boolean;
    data: ApiProperty[];
    meta: PropertyListMeta;
  };
}

export interface ApiInvestmentOpportunities {
  id: string;
  shares: number;
  amount: string | number;
  status: string;
  created_at: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    price_per_share?: string | number;
  };
}

export interface InvestmentOpportunitiesResponse {
  success: boolean;
  data: {
    data: ApiInvestmentOpportunities[];
    summary?: {
      total_investments?: number;
      total_invested?: number;
    };
  };
}

export interface ApiDocument {
  id: string;
  user_id: string;
  property_id?: string;
  document_name: string;
  document_type: string;
  document_url: string;
  qr_code?: string;
  is_verified: boolean;
  created_at: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

export interface DocumentResponse {
  success: boolean;
  data: {
    data: ApiDocument[];
    total: number;
  };
}

function buildQuery(
  params: PropertyQueryParams = {},
): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();

  return query ? `?${query}` : "";
}

export async function fetchProperties(
  params: PropertyQueryParams = {},
): Promise<PropertyListResponse> {
  return api<PropertyListResponse>(
    `/property/fetch-approve-property${buildQuery(params)}`,
  );
}

export async function fetchProperty(
  propertyId: string,
): Promise<{ success: boolean; data: ApiProperty }> {
  return api<{ success: boolean; data: ApiProperty }>(
    `/property/${propertyId}`,
  );
}

export async function fetchMyDocuments(): Promise<DocumentResponse> {
  return api<DocumentResponse>(
    "/document-vault/my-documents",
  );
}

export async function fetchDocument(
  documentId: string,
): Promise<{ success: boolean; data: ApiDocument }> {
  return api<{ success: boolean; data: ApiDocument }>(
    `/document-vault/${documentId}`,
  );
}

export async function deleteDocument(
  documentId: string,
): Promise<{
  success: boolean;
  data: {
    message: string;
  };
}> {
  return api<{
    success: boolean;
    data: {
      message: string;
    };
  }>(`/document-vault/${documentId}`, {
    method: "DELETE",
  });
}

/**
 * /investment/all is explicitly Admin only.
 * The backend remains the source of truth for authorization.
 */
export async function fetchAllInvestmentOpportunitiess(): Promise<InvestmentOpportunitiesResponse> {
  return api<InvestmentOpportunitiesResponse>("/investment/all");
}
