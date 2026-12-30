export type SearchResultType =
  | "property"
  | "investment"
  | "document";

export interface BaseSearchResult {
  id: string;
  type: SearchResultType;
  title: string;
}

export interface PropertySearchResult
  extends BaseSearchResult {
  type: "property";
  location: string;
  price: string;
  image: string;
  status?: string;
  premium?: boolean;
  beds: number;
  baths: number;
  area: string;
  propertyType: string;

  currency?: string;
  city?: string;
  state?: string;
  address?: string;
  verified?: boolean;
  availabilityStatus?: string;
  viewCount?: number;
  rating?: number;
  createdAt?: string;
}

export interface InvestmentOpportunitiesSearchResult
  extends BaseSearchResult {
  type: "investment";
  description: string;
  yield: string;
  minimumInvestmentOpportunities: string;
  fundedPercentage: number;
  fundingGoal: string;

  shares?: number;
  amount?: string;
  status?: string;
  propertyId?: string;
  propertyTitle?: string;
  city?: string;
}

export interface DocumentSearchResult
  extends BaseSearchResult {
  type: "document";
  description: string;
  size: string;
  icon: string;
  action: "download" | "view";

  documentUrl?: string;
  documentType?: string;
  propertyId?: string;
  propertyTitle?: string;
  city?: string;
  state?: string;
  verified?: boolean;
  createdAt?: string;
}

export type SearchResult =
  | PropertySearchResult
  | InvestmentOpportunitiesSearchResult
  | DocumentSearchResult;
