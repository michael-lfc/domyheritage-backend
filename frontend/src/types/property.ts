export type PropertyCategory = "buy" | "sell" | "lease" | "rent";

export type SellerType = "individual" | "agency";

export interface Property {
  id?: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: number | string;
  currency: string;
  price_usd?: number | string;
  price_includes_tax?: boolean;

  address: string;
  city: string;
  state: string;
  country: string;

  land_size?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;

  property_condition?: string;

  interior_features?: string[];
  outdoor_recreation_spaces?: string[];
  power_security?: string[];
  parking_accessibility?: string[];
  connectivity_entertainment?: string[];
  others?: string[];

  property_description?: string;
  virtual_tour?: string;
  floor_plan?: string;
  ownership_proof?: string;
  inspection_approval?: boolean;

  agency_fee?: number;
  seller_type?: SellerType;
  proof_of_authorization?: string;

  seller_full_name?: string;
  seller_phone_number?: string;
  seller_email?: string;

  images?: string[];

  status?: string;
  availability_status?: string;

  grade?: string;

  created_at?: string;
  updated_at?: string;
}

export type ListingCategory = "buy" | "sell" | "lease" | "rent";

export type PropertyPayload = CreatePropertyPayload;

export interface CreatePropertyPayload {
  property_title: string;
  property_type: string;
  property_category: string;
  price: number;
  currency: string;
  price_usd?: number;
  price_includes_tax?: boolean;

  address: string;
  city: string;
  state: string;
  country: string;

  land_size?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;

  property_condition?: string;

  interior_features?: string[];
  outdoor_recreation_spaces?: string[];
  power_security?: string[];
  parking_accessibility?: string[];
  connectivity_entertainment?: string[];
  others?: string[];

  property_description?: string;
  virtual_tour?: string;
  floor_plan?: string;
  ownership_proof?: string;
  inspection_approval?: boolean;

  agency_fee?: number;
  seller_type?: SellerType;
  proof_of_authorization?: string;

  seller_full_name?: string;
  seller_phone_number?: string;
  seller_email?: string;

  images?: string[];
  save_as_draft?: boolean;
}

export interface UploadResponse {
  success: boolean;
  data?: {
    url?: string;
    secure_url?: string;
    public_id?: string;
    resource_type?: string;
    original_filename?: string;
  };
  url?: string;
  secure_url?: string;
  public_id?: string;
  resource_type?: string;
}

export interface BulkUploadResponse {
  success: boolean;
  data?: {
    urls?: string[];
    files?: Array<{
      url?: string;
      secure_url?: string;
      public_id?: string;
      resource_type?: string;
      original_filename?: string;
    }>;
  };
}

export interface CreatePropertyResponse {
  success: boolean;
  data?: {
    success?: boolean;
    data?: {
      message?: string;
      property?: Property;
    };
  };
  message?: string;
  property?: Property;
}

export interface DocumentVaultUploadPayload {
  property_id: string;
  document_name: string;
  document_type: string;
  document_url: string;
}

export interface DocumentVaultUploadResponse {
  success: boolean;
  data?: {
    message?: string;
    document?: {
      id: string;
      user_id: string;
      property_id: string;
      document_name: string;
      document_type: string;
      document_url: string;
      qr_code?: string;
      is_verified: boolean;
      created_at: string;
      property?: {
        id: string;
        property_title: string;
        city: string;
        state: string;
      };
    };
  };
  message?: string;
}
