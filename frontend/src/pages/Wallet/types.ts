export type TransactionDirection = "in" | "out";

export type TransactionStatus =
  | "success"
  | "pending"
  | "completed"
  | "processing"
  | "failed"
  | "reversed"
  | "cancelled"
  | "refunded"
  | "disputed"
  | "in_escrow"
  | "unknown";

export type WalletTone = "primary" | "secondary";

export interface WalletBalance {
  total: number;
  changePercentage?: number;
  currency: string;
}

export interface WalletInfo {
  id: string;
  name: string;
  description: string;
  balance: number;
  icon: string;
  tone: WalletTone;
  currency?: string;
  isActive?: boolean;
}

export interface WalletAccount extends WalletInfo {}

export interface WalletTransaction {
  id: string;
  title: string;
  description: string;
  amount: number;
  type?: TransactionDirection;
  direction?: TransactionDirection;
  status: TransactionStatus;
  icon: string;
  iconTone?: "primary" | "secondary" | "neutral";
  reference?: string;
  currency?: string;
  createdAt?: string;
  property?: Record<string, unknown>;
  escrow?: Record<string, unknown>;
}

export interface WalletBalanceCurrency {
  currency: string;
  balance: string;
  escrow_held: string;
}

export interface WalletApiData {
  default_currency: string;
  balances: WalletBalanceCurrency[];
  supported_currencies: string[];
  can_withdraw: boolean;
}

export interface WalletApiResponse {
  success: boolean;
  data: WalletApiData;
  message?: string;
}

export interface TransactionApiItem {
  id: string;
  type: string;
  direction: TransactionDirection;
  status: string;
  amount: string;
  fee: string;
  currency: string;
  balance_after: string;
  reference: string;
  description: string;
  failure_reason: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface TransactionsApiResponse {
  success: boolean;
  data: {
    data: TransactionApiItem[];
    meta: {
      total: number;
      page: number;
      limit: number;
      total_pages: number;
    };
  };
  message?: string;
}

export interface TransactionStats {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number;
}

export interface TransactionStatsApiResponse {
  success?: boolean;
  message?: string;
  data?: TransactionStats;
}
