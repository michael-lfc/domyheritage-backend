import type {
  FeaturedProperty,
  RecommendedProperty,
  TrendingLocation,
} from "../types";

export const featuredProperties: FeaturedProperty[] = [
  {
    id: "victoria-estates",
    name: "Victoria Estates",
    price: "$2.4M",
    location: "Knightsbridge, London",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAqcFlDAw0v_ygDJJHpktQyRPTOEyyxXkRbWsbDz18aTIAxOATP1B1FHWrLaM7CJ9oCOaasIvOqRQje9Qj1GZpOmkh2m9GT4XnV0xRbDbGDe-aak-Yzcy_Hd9XBYciqKsreN6MpRPpQfjM1tm4xH6KTTRPb6wDWrQ28CtTc65PIgARny8ekFZYJ4F6rFSWMWPhIUC5U4pComgcdDqWJJBDk-haLQDh8OEGgG0rzv3Xbus0nGjI4ecyjeUYmXlvQ_TG0TsU-YSytac",
    beds: 5,
    baths: 4,
    area: "4,200 sqft",
    verified: true,
  },
  {
    id: "azure-cliff-manor",
    name: "Azure Cliff Manor",
    price: "$4.1M",
    location: "Santorini, Greece",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCioTJqmngRsu_AKVf3_6Jeridg4RVNty5pq6kFNC3rO8MI7AsROTZuyeH3s1CbJ7MiAHNe3x79Ny2IuK1-Ry-IoYlk0DkPkINEg-pFC-0nQD4Nz0Y9YPBOHK1FpJALTJZKvLTH5-9vU-PiV0miWoGu56p6nM_HP3I1bjd9ZZKbP8hnPL5y876PMVWJpaR04qR-ne9Jq3gU61nVuOclkEkH3LgAn0yw-okTxg1Fv3twFVVANPppcvcJBmHTpInBHrfSGgGHUExwFjw",
    beds: 4,
    area: "3,850 sqft",
    verified: true,
    feature: "Infinity Pool",
  },
  {
    id: "heritage-court",
    name: "Heritage Court",
    price: "₦850M",
    location: "Ikoyi, Lagos",
    image:
      "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85",
    beds: 4,
    baths: 4,
    area: "3,100 sqft",
    verified: true,
  },
];

export const trendingLocations: TrendingLocation[] = [
  {
    id: "london",
    name: "London Central",
    properties: "142 Properties Available",
    image:
      "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1400&q=85",
    size: "large",
  },
  {
    id: "paris",
    name: "Paris",
    image:
      "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=85",
    size: "medium",
  },
  {
    id: "dubai",
    name: "Dubai",
    image:
      "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=85",
    size: "medium",
  },
  {
    id: "tuscany",
    name: "Tuscany Retreats",
    image:
      "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?auto=format&fit=crop&w=1200&q=85",
    size: "wide",
  },
];

export const recommendedProperties: RecommendedProperty[] = [
  {
    id: "penthouse-suite",
    name: "Penthouse Suite",
    price: "$1.2M",
    location: "Upper East Side, New York",
    image:
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=900&q=85",
    beds: 3,
    baths: 2,
    status: "Ready to move",
    statusTone: "primary",
    description:
      "A masterfully restored heritage apartment featuring original crown molding and modern smart-home integrations.",
  },
  {
    id: "heritage-townhouse",
    name: "Heritage Townhouse",
    price: "$850k",
    location: "Georgetown, Washington DC",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85",
    beds: 4,
    baths: 3,
    status: "New Listing",
    statusTone: "secondary",
    description:
      "Prime location with authentic 19th-century architecture and a private gated courtyard for exclusive privacy.",
  },
  {
    id: "ikoyi-residence",
    name: "Ikoyi Heritage Residence",
    price: "₦620M",
    location: "Ikoyi, Lagos",
    image:
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=85",
    beds: 4,
    baths: 4,
    status: "Verified",
    statusTone: "primary",
    description:
      "A refined contemporary residence combining heritage-inspired architecture with modern Nigerian luxury living.",
  },
];
