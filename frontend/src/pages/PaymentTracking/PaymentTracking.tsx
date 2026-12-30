import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import PaymentStepper from "./components/PaymentStepper";
import TransactionStatusCard from "./components/TransactionStatusCard";
import ActivityLog from "./components/ActivityLog";
import PropertySummary from "./components/PropertySummary";
import PartiesInvolved from "./components/PartiesInvolved";
import SupportCard from "./components/SupportCard";

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type Transaction = {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at: string;
  updated_at?: string;
  property?: {
    id: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: string;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at: string;
    released_at?: string | null;
  };
  user?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

type Escrow = {
  id: string;
  transaction_id: string;
  status: string;
  released_at?: string | null;
  created_at: string;
  transaction?: Transaction;
};

type User = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  images?: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type PaymentTrackingData = {
  transaction: Transaction;
  escrow: Escrow;
  property: Property | null;
  user: User | null;
};

function unwrap<T>(response: T | ApiEnvelope<T>): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in (response as Record<string, unknown>)
  ) {
    const envelope = response as ApiEnvelope<T>;

    if (envelope.data !== undefined) {
      return envelope.data;
    }
  }

  return response as T;
}

function getTransactionId(): string | null {
  const params = new URLSearchParams(window.location.search);

  return (
    params.get("transactionId") ||
    params.get("id") ||
    localStorage.getItem("transaction_id") ||
    localStorage.getItem("transactionId")
  );
}

function formatAmount(amount: string | number | undefined, currency = "NGN") {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

  const numericAmount =
    typeof amount === "number"
      ? amount
      : Number(String(amount).replace(/,/g, ""));

  if (!Number.isNaN(numericAmount)) {
    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(numericAmount);
    } catch {
      return `${currency} ${numericAmount.toLocaleString()}`;
    }
  }

  return `${currency} ${amount}`;
}

function formatDate(value?: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function PaymentTracking() {
  const [data, setData] = useState<PaymentTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showReleaseConfirmation, setShowReleaseConfirmation] =
    useState(false);

  const transactionId = useMemo(() => getTransactionId(), []);

  const showMessage = useCallback((text: string) => {
    setMessage(text);

    window.setTimeout(() => {
      setMessage("");
    }, 3500);
  }, []);

  const loadPaymentData = useCallback(async () => {
    if (!transactionId) {
      setError(
        "No transaction ID was provided. Open this page with ?transactionId=<transaction-id>."
      );
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const transactionResponse = await api<Transaction | ApiEnvelope<Transaction>>(
        `/transaction/${encodeURIComponent(transactionId)}`
      );

      const transaction = unwrap(transactionResponse);

      const escrowResponse = await api<Escrow | ApiEnvelope<Escrow>>(
        `/escrow/${encodeURIComponent(transaction.id)}`
      );

      const escrow = unwrap(escrowResponse);

      let property: Property | null = null;

      const propertyId = transaction.property?.id || transaction.property_id;

      if (propertyId) {
        try {
          const propertyResponse = await api<
            Property | ApiEnvelope<Property>
          >(`/property/${encodeURIComponent(propertyId)}`);

          property = unwrap(propertyResponse);
        } catch (propertyError) {
          console.warn("Property detail could not be loaded:", propertyError);

          if (transaction.property) {
            property = transaction.property;
          }
        }
      }

      let user: User | null = transaction.user || null;

      try {
        const userResponse = await api<User | ApiEnvelope<User>>(
          "/user/fetch-user"
        );

        user = unwrap(userResponse);
      } catch (userError) {
        console.warn("Logged-in user profile could not be loaded:", userError);
      }

      setData({
        transaction,
        escrow,
        property,
        user,
      });
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load transaction details.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [transactionId]);

  useEffect(() => {
    void loadPaymentData();
  }, [loadPaymentData]);

  const handleReleaseEscrow = async () => {
    if (!data?.escrow?.id) {
      showMessage("Escrow information is unavailable.");
      return;
    }

    try {
      setActionLoading(true);

      const response = await api<{
        success?: boolean;
        data?: {
          message?: string;
          payout_reference?: string;
        };
        message?: string;
      }>(`/escrow/release/${encodeURIComponent(data.escrow.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          reason: "Buyer confirmed property receipt",
        }),
      });

      setShowReleaseConfirmation(false);

      const successMessage =
        response?.data?.message ||
        response?.message ||
        "Escrow released successfully.";

      showMessage(successMessage);

      await loadPaymentData();
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to release escrow.";

      showMessage(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleContactSupport = async () => {
    if (!data) {
      showMessage("Transaction information is unavailable.");
      return;
    }

    const currentData = data;

    const email =
      currentData.user?.email ||
      currentData.transaction.user?.email ||
      "";

    if (!email) {
      showMessage("Your email address could not be determined.");
      return;
    }

    try {
      setActionLoading(true);

      await api("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email,
          issue_title: `Assistance with transaction ${currentData.transaction.reference}`,
          issue_description: `I need assistance with transaction ${currentData.transaction.reference}.`,
        }),
      });

      showMessage("Support ticket created successfully.");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to create support ticket.";

      showMessage(message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] pb-8">
        <main className="mx-auto max-w-[1280px] px-5 py-10 sm:px-6 lg:px-12">
          <div className="rounded-[20px] border border-slate-200 bg-white p-8 text-center shadow-sm">
            <span className="material-symbols-outlined animate-spin text-4xl text-[#00366c]">
              progress_activity
            </span>
            <p className="mt-4 text-sm font-medium text-slate-600">
              Loading transaction details...
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] pb-8">
        <main className="mx-auto max-w-[1280px] px-5 py-10 sm:px-6 lg:px-12">
          <div className="rounded-[20px] border border-red-200 bg-white p-8 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <span className="material-symbols-outlined">error</span>
              </div>

              <div>
                <h1 className="text-lg font-bold text-[#00366c]">
                  Unable to load payment tracking
                </h1>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {error || "Transaction information is unavailable."}
                </p>

                <button
                  type="button"
                  onClick={() => void loadPaymentData()}
                  className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    refresh
                  </span>
                  Try Again
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const property = data.property || data.transaction.property;
  const propertyName =
    property?.property_title || "Property Transaction";

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-8">
      {message && (
        <div
          role="status"
          className="fixed right-4 top-4 z-[100] flex max-w-sm items-center gap-3 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          <span className="material-symbols-outlined text-[20px]">
            check_circle
          </span>
          <span>{message}</span>
        </div>
      )}

      {showReleaseConfirmation && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-5">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <span className="material-symbols-outlined">
                  account_balance
                </span>
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Release escrow funds?
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  This confirms receipt of the property and triggers the
                  backend's real Paystack payout to the seller.
                </p>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowReleaseConfirmation(false)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void handleReleaseEscrow()}
                className="min-h-11 flex-1 rounded-xl bg-[#00366c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:opacity-50"
              >
                {actionLoading ? "Processing..." : "Confirm Release"}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-5 py-7 sm:px-6 lg:px-12 lg:py-10">
        <header className="mb-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500"
          >
            <span>Transactions</span>
            <span className="material-symbols-outlined text-[16px]">
              chevron_right
            </span>
            <span className="font-semibold text-[#00366c]">
              Active Escrow
            </span>
          </nav>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#795900]">
                Payment Tracking
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                Transaction: {propertyName}
              </h1>

              <p className="mt-2 max-w-2xl text-sm text-slate-500">
                Monitor escrow progress, inspection approval, and the final
                release of funds.
              </p>

              <p className="mt-2 text-xs font-medium text-slate-400">
                Reference: {data.transaction.reference}
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadPaymentData()}
              className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[19px]">
                refresh
              </span>
              Refresh
            </button>
          </div>
        </header>

        <PaymentStepper
          transactionStatus={data.transaction.status}
          escrowStatus={data.escrow.status}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <TransactionStatusCard
              transaction={{
                amount: formatAmount(
                  data.transaction.amount,
                  data.transaction.currency || "NGN"
                ),
                escrowId: data.escrow.id,
                releaseDate: data.escrow.released_at
                  ? formatDate(data.escrow.released_at)
                  : "Pending",
                status: data.escrow.status,
                reference: data.transaction.reference,
              }}
              onApproveInspection={() =>
                setShowReleaseConfirmation(true)
              }
              onViewReport={() =>
                showMessage(
                  "No inspection-report endpoint is available in the provided API."
                )
              }
              actionLoading={actionLoading}
            />

            <ActivityLog
              transaction={data.transaction}
              escrow={data.escrow}
            />
          </div>

          <aside className="space-y-6">
            <PropertySummary
              transaction={data.transaction}
              property={property}
            />

            <PartiesInvolved
              transaction={data.transaction}
              user={data.user}
            />

            <SupportCard
              onContact={() => void handleContactSupport()}
              loading={actionLoading}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
