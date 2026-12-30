import type { PaymentMethod, Preference, QuickAction, UserProfile } from "../types";

export const user: UserProfile = {
  id: "1",
  fullName: "Heritage Member",
  avatar: "",
  verified: true,
  roles: ["Investor", "Landlord", "Vested Partner"]
};

export const quickActions: QuickAction[] = [];

export const paymentMethods: PaymentMethod[] = [];

export const preferences: Preference[] = [];
