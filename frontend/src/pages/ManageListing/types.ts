export interface PropertyImage {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
}

export interface PropertyUser {
  id?: string;
  first_name?: string;
  last_name?: string;
}

export interface ManagedProperty {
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
  images: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating: number;
  view_count: number;

  status?: string;
  availability_status: string;

  /*
   * Keep verification and approval separate.
   */
  is_verified: boolean;

  /*
   * Some backend responses may expose one of these fields.
   * They are optional because /user/my-properties may not return
   * them in every response.
   */
  is_approved?: boolean;
  approved?: boolean;
  approval_status?: string;
  approvalStatus?: string;

  user?: PropertyUser;
  created_at: string;
}

export interface PropertyListMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface PropertyListResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      data?: ManagedProperty[];
      meta?: PropertyListMeta;
    };
  };
}

export interface LandlordSummary {
  total_properties: number;
  active_properties: number;
  pending_properties: number;
  total_tenants: number;
  active_tenants: number;
  total_revenue: number;
  pending_maintenance_tickets: number;
}

export interface LandlordDashboardResponse {
  success?: boolean;
  data?: {
    role?: string;
    summary?: LandlordSummary;
    recent_properties?: ManagedProperty[];
  };
}

export interface SupportTicket {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SupportResponse {
  data?: SupportTicket[];
  meta?: PropertyListMeta;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface DeletePropertyResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      message?: string;
    };
  };
}

export interface CreateSupportTicketResponse {
  message?: string;
  ticket?: SupportTicket;
}
