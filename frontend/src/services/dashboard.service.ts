import { api } from "./api";

/* =========================================================
 * API TYPES
 * ======================================================= */

export interface DashboardProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  nationality: string | null;
  state_of_origin: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  bio: string | null;
  agency_name: string | null;
  agency_address: string | null;
  years_experience: number | null;
  license_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardPropertyImage {
  id: string;
  image_url: string;
  is_primary: boolean;
}

export interface DashboardPropertyUser {
  id: string;
  first_name: string;
  last_name: string;
}

export interface DashboardProperty {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: number | string;
  currency: string;
  address: string;
  city: string;
  state: string;
  bedrooms: number;
  bathrooms: number;
  is_verified: boolean;
  availability_status: string;
  view_count: number;
  avg_rating: number;
  images: DashboardPropertyImage[];
  user: DashboardPropertyUser;
  created_at: string;
}

export interface DashboardTransactionProperty {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: number | string;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
}

export interface DashboardTransactionEscrow {
  id?: string;
  status?: string;
  amount?: number | string;
  release_status?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardTransaction {
  id: string;
  reference: string;
  amount: number | string;
  currency: string;
  status: string;
  type: string;
  created_at: string;
  property?: DashboardTransactionProperty | null;
  escrow?: DashboardTransactionEscrow | null;
}

export interface DashboardStats {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number | string;
}

export interface DashboardWallet {
  id: string;
  user_id: string;
  balance: number | string;
  currency: string;
  is_active: boolean;
  created_at: string;
}

export interface DashboardSubscriptionPlan {
  id?: string;
  name?: string;
  price?: number | string;
  duration?: string;
  [key: string]: unknown;
}

export interface DashboardSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  is_active: boolean;
  expires_at: string;
  plan: DashboardSubscriptionPlan | null;
}

/* =========================================================
 * API RESPONSE TYPES
 * ======================================================= */

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

/* ---------------------------------------------------------
 * Properties
 *
 * Actual API shape:
 *
 * {
 *   success: true,
 *   data: {
 *     success: true,
 *     data: {
 *       data: [...],
 *       meta: {...}
 *     }
 *   }
 * }
 * ------------------------------------------------------- */

interface PropertiesMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface PropertiesPage {
  data?: DashboardProperty[];
  meta?: PropertiesMeta;
}

interface PropertiesInnerResponse {
  success?: boolean;
  data?: PropertiesPage;
}

interface PropertiesApiResponse {
  success?: boolean;
  data?: PropertiesInnerResponse;
}

/* ---------------------------------------------------------
 * Transactions
 * ------------------------------------------------------- */

interface TransactionsCollection {
  data?: DashboardTransaction[];
  items?: DashboardTransaction[];
  transactions?: DashboardTransaction[];
}

type TransactionsApiResponse =
  | ApiEnvelope<
      | DashboardTransaction[]
      | DashboardTransaction
      | TransactionsCollection
    >
  | DashboardTransaction[]
  | DashboardTransaction
  | TransactionsCollection;

/* ---------------------------------------------------------
 * Other endpoints
 * ------------------------------------------------------- */

type StatsApiResponse =
  | DashboardStats
  | ApiEnvelope<DashboardStats>;

type WalletApiResponse =
  | DashboardWallet
  | ApiEnvelope<DashboardWallet>;

type SubscriptionApiResponse =
  | DashboardSubscription
  | null
  | ApiEnvelope<DashboardSubscription | null>;

/* =========================================================
 * HELPERS
 * ======================================================= */

function unwrap<T>(response: T | ApiEnvelope<T>): T {
  if (
    response !== null &&
    typeof response === "object" &&
    "data" in response
  ) {
    const data = (response as ApiEnvelope<T>).data;

    if (data !== undefined) {
      return data as T;
    }
  }

  return response as T;
}

function isTransaction(
  value: unknown,
): value is DashboardTransaction {
  if (!value || typeof value !== "object") {
    return false;
  }

  const transaction = value as Partial<DashboardTransaction>;

  return (
    typeof transaction.id === "string" &&
    typeof transaction.reference === "string" &&
    transaction.amount !== undefined &&
    typeof transaction.status === "string"
  );
}

/* =========================================================
 * DASHBOARD SERVICE
 * ======================================================= */

export const dashboardService = {
  /* -------------------------------------------------------
   * GET /user/fetch-user
   * ----------------------------------------------------- */

  async getProfile(): Promise<DashboardProfile> {
    const response = await api<
      DashboardProfile | ApiEnvelope<DashboardProfile>
    >("/user/fetch-user", {
      method: "GET",
    });

    return unwrap(response);
  },

  /* -------------------------------------------------------
   * GET /user/my-properties
   *
   * Actual API response:
   *
   * response
   *   └── data
   *       └── data
   *           └── data: DashboardProperty[]
   *           └── meta
   * ----------------------------------------------------- */

  async getProperties(): Promise<DashboardProperty[]> {
    const response = await api<PropertiesApiResponse>(
      "/user/my-properties",
      {
        method: "GET",
      },
    );

    const outerData = response.data;

    if (!outerData) {
      return [];
    }

    const propertiesPage = outerData.data;

    if (!propertiesPage) {
      return [];
    }

    if (!Array.isArray(propertiesPage.data)) {
      return [];
    }

    return propertiesPage.data;
  },

  /* -------------------------------------------------------
   * GET /user/my-transactions
   *
   * The supplied API example shows:
   *
   * {
   *   success: true,
   *   data: {
   *     id,
   *     reference,
   *     amount,
   *     ...
   *   }
   * }
   *
   * The service normalizes that to:
   *
   * DashboardTransaction[]
   *
   * It also supports an array response if the backend later
   * changes this endpoint to return a collection.
   * ----------------------------------------------------- */

  async getTransactions(): Promise<DashboardTransaction[]> {
    const response = await api<TransactionsApiResponse>(
      "/user/my-transactions",
      {
        method: "GET",
      },
    );

    /*
     * First unwrap the standard:
     *
     * {
     *   success: true,
     *   data: ...
     * }
     */
    const data = unwrap(response);

    /* -----------------------------------------------------
     * Case 1:
     *
     * data = DashboardTransaction[]
     * --------------------------------------------------- */

    if (Array.isArray(data)) {
      return data.filter(isTransaction);
    }

    /* -----------------------------------------------------
     * Case 2:
     *
     * data = DashboardTransaction
     * --------------------------------------------------- */

    if (isTransaction(data)) {
      return [data];
    }

    /* -----------------------------------------------------
     * Case 3:
     *
     * data = {
     *   data: [...]
     * }
     *
     * or:
     *
     * data = {
     *   items: [...]
     * }
     *
     * or:
     *
     * data = {
     *   transactions: [...]
     * }
     * --------------------------------------------------- */

    if (
      data !== null &&
      typeof data === "object"
    ) {
      const collection = data as TransactionsCollection;

      if (Array.isArray(collection.data)) {
        return collection.data.filter(isTransaction);
      }

      if (Array.isArray(collection.items)) {
        return collection.items.filter(isTransaction);
      }

      if (Array.isArray(collection.transactions)) {
        return collection.transactions.filter(isTransaction);
      }

      /*
       * Handles:
       *
       * {
       *   data: {
       *     id: "...",
       *     reference: "...",
       *     ...
       *   }
       * }
       */
      if (isTransaction(collection.data)) {
        return [collection.data];
      }
    }

    return [];
  },

  /* -------------------------------------------------------
   * GET /transaction/stats/my-stat
   *
   * Actual API:
   *
   * {
   *   total_transactions: 25,
   *   completed: 10,
   *   pending: 5,
   *   in_escrow: 7,
   *   disputed: 2,
   *   refunded: 1,
   *   total_amount_spent: 125000000
   * }
   * ----------------------------------------------------- */

  async getStats(): Promise<DashboardStats> {
    const response = await api<StatsApiResponse>(
      "/transaction/stats/my-stat",
      {
        method: "GET",
      },
    );

    return unwrap(response);
  },

  /* -------------------------------------------------------
   * GET /user/my-wallet
   * ----------------------------------------------------- */

  async getWallet(): Promise<DashboardWallet> {
    const response = await api<WalletApiResponse>(
      "/user/my-wallet",
      {
        method: "GET",
      },
    );

    return unwrap(response);
  },

  /* -------------------------------------------------------
   * GET /user/my-subscription
   * ----------------------------------------------------- */

  async getSubscription(): Promise<DashboardSubscription | null> {
    try {
      const response = await api<SubscriptionApiResponse>(
        "/user/my-subscription",
        {
          method: "GET",
        },
      );

      return unwrap(response);
    } catch (error) {
      /*
       * Subscription should not prevent the rest of the
       * dashboard from loading.
       */
      console.warn(
        "Unable to load subscription:",
        error,
      );

      return null;
    }
  },

  /* -------------------------------------------------------
   * LOAD COMPLETE DASHBOARD
   * ----------------------------------------------------- */

  async getDashboardData() {
    const [
      profile,
      properties,
      transactions,
      stats,
      wallet,
      subscription,
    ] = await Promise.all([
      this.getProfile(),
      this.getProperties(),
      this.getTransactions(),
      this.getStats(),
      this.getWallet(),
      this.getSubscription(),
    ]);

    return {
      profile,
      properties,
      transactions,
      stats,
      wallet,
      subscription,
    };
  },
};
