export interface InvestmentOpportunitiesAsset {
  id: string;
  name: string;
  location: string;
  tier: string;
  image: string;
  roi: string;
  yield: string;
  risk: string;
  sharePrice: string;
}

export interface PortfolioStats {
  totalValue: string;
  yearlyChange: string;
  activeAssets: string;
  monthlyYield: string;
  rentalDividends: string;
  appreciation: string;
  rentalProgress: number;
  appreciationProgress: number;
}

export interface MarketDataPoint {
  label: string;
  value: number;
}

export interface InvestmentOpportunitiesInsight {
  title: string;
  description: string;
  highlight: string;
}

export interface MarketReport {
  title: string;
  subtitle: string;
}
