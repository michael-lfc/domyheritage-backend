export interface WelcomeFeature {
  icon: string;
  title: string;
  description: string;
  href: string;
}

export const welcomeFeatures: WelcomeFeature[] = [
  {
    icon: "search",
    title: "Explore Properties",
    description:
      "Discover residential, commercial, and investment properties across carefully selected locations.",
    href: "/explore-properties",
  },
  {
    icon: "account_balance",
    title: "Invest With Clarity",
    description:
      "Explore property investment opportunities with transparent information and portfolio visibility.",
    href: "/investment-opportunities",
  },
  {
    icon: "account_balance_wallet",
    title: "Manage Your Assets",
    description:
      "Keep your property assets, transactions, and portfolio activity organized in one digital workspace.",
    href: "/wallet",
  },
  {
    icon: "public",
    title: "Diaspora Services",
    description:
      "Manage property interests remotely with verification, documentation, project monitoring, and support.",
    href: "/diaspora-services",
  },
];
