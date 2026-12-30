import type {
  InvestmentOpportunitiesDetails,
  PropertyApiData,
  PropertyReviewApi,
} from "../../services/propertyDetailsApi";

export type PropertyDetailsData = PropertyApiData;

export interface PropertyDetailsState {
  property: PropertyApiData | null;
  investment: InvestmentOpportunitiesDetails | null;
  reviews: PropertyReviewApi[];
  averageRating: number;
  reviewCount: number;
  isFavorite: boolean;
}
