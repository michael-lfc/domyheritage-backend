import {
  Activity,
  CircleDollarSign,
  FileCheck2,
  HelpCircle,
  Shield,
  Users,
} from "lucide-react";

export const navigationItems = [
  {
    label: "System Overview",
    icon: Activity,
    active: true,
  },
  {
    label: "User Management",
    icon: Users,
    href: "/admin/users",
  },
  {
    label: "Property Verification",
    icon: FileCheck2,
    href: "/admin/property-verification",
  },
  {
    label: "Financial Oversight",
    icon: CircleDollarSign,
    href: "/admin/financial-oversight",
  },
];

export const secondaryNavigation = [
  {
    label: "Security Logs",
    icon: Shield,
    href: "/admin/security-logs",
  },
  {
    label: "Help Center",
    icon: HelpCircle,
    href: "/admin/help",
  },
];
