export interface UserProfile {
  id?: string;

  first_name?: string;
  last_name?: string;
  fullName?: string;

  email?: string;
  phone?: string;
  phone_number?: string;

  avatar?: string;
  profile_image?: string;
  profile_picture?: string;

  verified?: boolean;
  is_verified?: boolean;
  identity_verified?: boolean;

  roles?: string[];
  role?: string;

  [key: string]: unknown;
}

export interface QuickAction {
  id: string;
  title: string;
  description?: string;
  icon: string;
  href?: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  details?: string;
  status?: string;
  icon?: string;
}

export interface Preference {
  id: string;
  label: string;
  description?: string;
  value?: boolean | string;
  icon?: string;
}

export interface SecurityItem {
  id: string;
  label: string;
  description?: string;
  status?: string;
  enabled?: boolean;
}

export interface PropertyShowcase {
  id: string;
  name: string;
  location?: string;
  image?: string;
  value?: number;
}
