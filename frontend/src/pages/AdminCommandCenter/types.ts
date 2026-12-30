export type UserMetrics = {
  total_users: number;
  total_agents: number;
  active_users: number;
  suspended_users: number;
  verified_users: number;
  new_users_this_month: number;
};

export type PendingProperty = {
  id: string;
  property_title: string;
  status: string;
  images?: {
    id?: string;
    url?: string;
    is_primary?: boolean;
  }[];
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
  };
};

export type PendingPropertiesResponse = {
  data?: PendingProperty[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

export type PendingVerification = {
  id: string;
  document_type: string;
  document_purpose?: string;
  document_url?: string;
  mime_type?: string;
  file_size?: number;
  viewable?: boolean;
  status: string;
  created_at: string;
  rejection_reason?: string | null;
  reason?: string | null;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    kyc_verification_method?: string;
  };
};

export type PaymentSummary = {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  failed: number;
  refunded: number;
};

export type Transaction = {
  id: string;
  reference: string;
  amount: string | number;
  currency: string;
  status: string;
  type: string;
  user_id?: string;
  property_id?: string;
  created_at: string;
  updated_at: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: {
      id?: string;
      url?: string;
      is_primary?: boolean;
    }[];
  };
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

export type TransactionSummaryResponse = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
  summary?: {
    total_revenue?: number;
  };
};

export type EscrowMetrics = {
  held: number;
  released: number;
  disputed: number;
  refunded: number;
  releasing: number;
  refunding: number;
  payout_failed: number;
  total: number;
};

export type SupportMetrics = {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
};

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

export type AlertItem = {
  id: string;
  property: string;
  reference: string;
  status: string;
  age: string;
  source: "property" | "verification";
};

export type CityActivity = {
  city: string;
  state?: string;
  count: number;
};
