import type { RoleOption } from "../types";

export const roles: RoleOption[] = [
  {
    id: "buyer",
    title: "Buyer",
    description:
      "Looking for a new home or investment property.",
    icon: "shopping_cart",
  },
  {
    id: "investor",
    title: "Investor",
    description:
      "Institutional or individual seeking high-yield heritage assets.",
    icon: "trending_up",
  },
  {
    id: "landlord",
    title: "Landlord",
    description:
      "Manage your rental portfolio and track performance.",
    icon: "real_estate_agent",
  },
  {
    id: "tenant",
    title: "Tenant",
    description:
      "Discover long-term rentals in premium locations.",
    icon: "key",
  },
  {
    id: "agent",
    title: "Agent",
    description:
      "Industry professional managing client listings and sales.",
    icon: "badge",
  },
  {
    id: "developer",
    title: "Developer",
    description:
      "Overseeing large-scale heritage restoration projects and new builds with institutional grade standards.",
    icon: "architecture",
    span: "wide",
  },
  {
    id: "guest",
    title: "Guest",
    description:
      "Just browsing the ecosystem without a specific goal yet.",
    icon: "visibility",
  },
];
