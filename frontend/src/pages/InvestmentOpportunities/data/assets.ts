import type {
  InvestmentOpportunitiesAsset,
  InvestmentOpportunitiesInsight,
  MarketDataPoint,
  MarketReport,
  PortfolioStats,
} from "../types";

export const portfolioStats: PortfolioStats = {
  totalValue: "$248,500.00",
  yearlyChange: "+12.4% this year",
  activeAssets: "14 Properties",
  monthlyYield: "$1,840.50",
  rentalDividends: "$1,200",
  appreciation: "$640",
  rentalProgress: 75,
  appreciationProgress: 45,
};

export const featuredAssets: InvestmentOpportunitiesAsset[] = [
  {
    id: "azure-coast",
    name: "Azure Coast Residences",
    location: "Monaco, FR",
    tier: "Prestige Tier",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85",
    roi: "14.2%",
    yield: "6.8%",
    risk: "Low",
    sharePrice: "$2,500",
  },
  {
    id: "kensington-suites",
    name: "The Kensington Suites",
    location: "London, UK",
    tier: "Institutional",
    image:
      "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=85",
    roi: "11.5%",
    yield: "8.1%",
    risk: "Stable",
    sharePrice: "$1,200",
  },
  {
    id: "silicon-tower",
    name: "Silicon Tower II",
    location: "Singapore",
    tier: "High Growth",
    image:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=85",
    roi: "18.5%",
    yield: "4.2%",
    risk: "Moderate",
    sharePrice: "$5,000",
  },
];

export const marketData: MarketDataPoint[] = [
  { label: "JAN", value: 40 },
  { label: "MAR", value: 55 },
  { label: "MAY", value: 50 },
  { label: "JUL", value: 70 },
  { label: "SEP", value: 65 },
  { label: "NOV", value: 85 },
  { label: "DEC", value: 80 },
];

export const investmentInsight: InvestmentOpportunitiesInsight = {
  title: "Heritage Insight",
  description:
    "Luxury rentals in Mediterranean hubs are projected to see a 15% yield increase due to shifting tourism trends. Consider diversifying into fractional hospitality shares.",
  highlight: "15% yield increase",
};

export const marketReport: MarketReport = {
  title: "Market Report",
  subtitle: "Q4 Real Estate Outlook",
};
