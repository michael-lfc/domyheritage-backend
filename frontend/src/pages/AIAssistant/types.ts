export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  message: string;
  timestamp: string;
}

export interface Suggestion {
  id: string;
  label: string;
}

export interface MarketComparison {
  market: string;
  roi: string;
  status: "buy" | "hold" | "sell";
}

export interface PremiumInsight {
  title: string;
  description: string;
  button: string;
}

export interface Recommendation {
  id: string;
  title: string;
  location: string;
  price: string;
  roi: string;
  image: string;
  badges: string[];
}
