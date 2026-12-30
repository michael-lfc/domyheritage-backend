/*
 * Investor Portfolio
 *
 * Portfolio data is now supplied by the backend APIs.
 *
 * This file intentionally contains no mock portfolio
 * metrics or investment opportunities.
 */

export interface PortfolioMetric {
  label: string;
  value: string;
  change?: string;
  changeType?: "positive" | "neutral";
}
