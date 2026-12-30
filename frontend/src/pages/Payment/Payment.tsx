import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  WalletCards,
  XCircle,
} from "lucide-react";

import { api } from "../../services/api";
import { fetchPropertyDetails } from "../../services/propertyDetailsApi";

type PaymentStatus =
  | "pending"
  | "in_escrow"
  | "completed"
  | "disputed"
  | "failed"
  | "refunded";

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: PaymentStatus | string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
};

type PaymentSummary = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  failed?: number;
  refunded?: number;
};

type PaymentInitResponse = {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

type PaymentVerification = {
  message?: string;
  status?: string;
  reference?: string;
  amount?: string | number;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

type TransactionHistoryResponse =
  | Transaction[]
  | {
      data?: Transaction[];
      items?: Transaction[];
      transactions?: Transaction[];
      total?: number;
      totalItems?: number;
      page?: number;
      limit?: number;
      totalPages?: number;
    };

const FALLBACK_CURRENCY = "NGN";

function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in (payload as Record<string, unknown>)
  ) {
    const possible = payload as ApiEnvelope<T>;

    if (possible.data !== undefined) {
      return possible.data;
    }
  }

  return payload as T;
}

function formatMoney(
  amount: string | number | undefined,
  currency = FALLBACK_CURRENCY,
) {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0`;
  }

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

function formatDate(value?: string) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getStatusClasses(status?: string) {
  switch (status) {
    case "completed":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "in_escrow":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "disputed":
      return "bg-orange-50 text-orange-700 ring-orange-200";
    case "failed":
      return "bg-red-50 text-red-700 ring-red-200";
    case "refunded":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
}

function getStatusIcon(status?: string) {
  switch (status) {
    case "completed":
      return CheckCircle2;
    case "in_escrow":
      return ShieldCheck;
    case "pending":
      return Clock3;
    case "failed":
    case "refunded":
      return XCircle;
    case "disputed":
      return TriangleAlert;
    default:
      return Clock3;
  }
}

function extractTransactions(
  response: TransactionHistoryResponse | ApiEnvelope<TransactionHistoryResponse>,
) {
  const payload = unwrap(response);

  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    const objectPayload = payload as {
      data?: Transaction[];
      items?: Transaction[];
      transactions?: Transaction[];
    };

    return (
      objectPayload.data ??
      objectPayload.items ??
      objectPayload.transactions ??
      []
    );
  }

  return [];
}

function getStoredValue(keys: string[]) {
  for (const key of keys) {
    const value = localStorage.getItem(key);

    if (value) {
      return value;
    }
  }

  return "";
}

function readPaymentContext() {
  const raw =
    localStorage.getItem("payment_context") ??
    localStorage.getItem("checkout_context") ??
    localStorage.getItem("selected_property") ??
    localStorage.getItem("selectedProperty");

  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    return {
      propertyId:
        typeof parsed.property_id === "string"
          ? parsed.property_id
          : typeof parsed.propertyId === "string"
            ? parsed.propertyId
            : typeof parsed.id === "string"
              ? parsed.id
              : "",
      propertyTitle:
        typeof parsed.property_title === "string"
          ? parsed.property_title
          : typeof parsed.title === "string"
            ? parsed.title
            : "",
      amount:
        typeof parsed.amount === "number" || typeof parsed.amount === "string"
          ? parsed.amount
          : typeof parsed.price === "number" || typeof parsed.price === "string"
            ? parsed.price
            : "",
      currency:
        typeof parsed.currency === "string" ? parsed.currency : FALLBACK_CURRENCY,
    };
  } catch {
    return {};
  }
}

const Payment = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [amount, setAmountState] = useState("");
  const [originalAmount, setOriginalAmount] = useState("");
  const [originalCurrency, setOriginalCurrency] = useState(FALLBACK_CURRENCY);
  const [convertedAmount, setConvertedAmount] = useState<number | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [fxError, setFxError] = useState("");

  // Keep the original entered/property amount separate from the converted display.
  const setAmount = (value: string) => {
    setAmountState(value);
    setOriginalAmount(value);
  };
  const [currency, setCurrency] = useState(FALLBACK_CURRENCY);
  const [paymentType, setPaymentType] = useState("property_purchase");
  const [propertyId, setPropertyId] = useState("");
  const [authoritativePropertyPrice, setAuthoritativePropertyPrice] = useState<number | null>(null);
  const [propertyPriceLoading, setPropertyPriceLoading] = useState(false);
  const [propertyPriceError, setPropertyPriceError] = useState("");

  const isPropertyPayment =
    Boolean(propertyId.trim()) && paymentType === "property_purchase";

const [propertyTitle, setPropertyTitle] = useState("");
  const [reference, setReference] = useState("");

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [paymentInitialized, setPaymentInitialized] =
    useState<PaymentInitResponse | null>(null);

  const [verification, setVerification] =
    useState<PaymentVerification | null>(null);

  const [escrowTransactionId, setEscrowTransactionId] =
    useState("");

  const userRole = (
    getStoredValue(["user_role", "role", "userRole"]) || ""
  ).toLowerCase();

  const isAdmin =
    userRole === "admin" ||
    userRole === "administrator" ||
    userRole === "super_admin";

  const callbackUrl = useMemo(() => {
    return `${window.location.origin}/payment`;
  }, []);

  const loadTransactionHistory = useCallback(async () => {
    setHistoryLoading(true);

    try {
      const query = new URLSearchParams();

      query.set("page", "1");
      query.set("limit", "10");
      query.set("order", "desc");

      if (search.trim()) {
        query.set("search", search.trim());
      }

      if (statusFilter) {
        query.set("status", statusFilter);
      }

      const response = await api(
        `/transaction/my-history?${query.toString()}`,
        {
          method: "GET",
        },
      );

      const parsed = extractTransactions(
        response as TransactionHistoryResponse | ApiEnvelope<TransactionHistoryResponse>,
      );

      setTransactions(parsed);
    } catch (requestError) {
      console.error("Failed to load transaction history:", requestError);
    } finally {
      setHistoryLoading(false);
    }
  }, [search, statusFilter]);

  const loadAdminSummary = useCallback(async () => {
    if (!isAdmin) {
      return;
    }

    setSummaryLoading(true);

    try {
      const response = await api("/payment/summary", {
        method: "GET",
      });

      const parsed = unwrap(response as ApiEnvelope<PaymentSummary>);

      setSummary(parsed ?? null);
    } catch (requestError) {
      console.error("Failed to load payment summary:", requestError);
    } finally {
      setSummaryLoading(false);
    }
  }, [isAdmin]);

  const verifyPayment = useCallback(
    async (paymentReference: string) => {
      if (!paymentReference) {
        return;
      }

      setVerifying(true);
      setError("");
      setSuccess("");
      setEscrowTransactionId("");

      try {
        const response = await api(
          `/payment/verify/${encodeURIComponent(paymentReference)}`,
          {
            method: "GET",
          },
        );

        const result = unwrap(
          response as ApiEnvelope<PaymentVerification>,
        );

        setVerification(result ?? null);
        setReference(paymentReference);

        if (result?.status === "in_escrow") {
          setSuccess(
            result.message ??
              "Payment verified successfully. Funds are now held in escrow.",
          );
        } else {
          setSuccess(result?.message ?? "Payment verification completed.");
        }

        // Resolve the verified payment reference to its backend transaction UUID.
        const historyQuery = new URLSearchParams();
        historyQuery.set("page", "1");
        historyQuery.set("limit", "50");
        historyQuery.set("order", "desc");

        const historyResponse = await api(
          `/transaction/my-history?${historyQuery.toString()}`,
          {
            method: "GET",
          },
        );

        const matchingTransaction = extractTransactions(
          historyResponse as
            | TransactionHistoryResponse
            | ApiEnvelope<TransactionHistoryResponse>,
        ).find(
          (transaction) =>
            typeof transaction.id === "string" &&
            transaction.id.trim().length > 0 &&
            transaction.reference?.trim() === paymentReference.trim(),
        );

        if (matchingTransaction?.id) {
          setEscrowTransactionId(matchingTransaction.id);
        }

        await loadTransactionHistory();
        await loadAdminSummary();
      } catch (requestError) {
        console.error("Payment verification failed:", requestError);

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Payment verification failed. Please try again.",
        );
      } finally {
        setVerifying(false);
      }
    },
    [loadAdminSummary, loadTransactionHistory],
  );

  useEffect(() => {
    const context = readPaymentContext();

    const queryPropertyId =
      searchParams.get("property_id") ??
      searchParams.get("propertyId") ??
      "";

    const queryAmount =
      searchParams.get("amount") ??
      "";

    const queryTitle =
      searchParams.get("title") ??
      "";

    const queryReference =
      searchParams.get("reference") ??
      searchParams.get("trxref") ??
      "";

    const queryType =
      searchParams.get("type") ??
      "property_purchase";

    const queryCurrency =
      searchParams.get("currency") ??
      FALLBACK_CURRENCY;

    const resolvedPropertyId =
      queryPropertyId ||
      context.propertyId ||
      getStoredValue([
        "payment_property_id",
        "selected_property_id",
        "property_id",
      ]);

    const resolvedAmount =
      queryAmount ||
      String(
        context.amount ??
          getStoredValue([
            "payment_amount",
            "checkout_amount",
            "property_price",
          ]),
      );

    const resolvedReference =
      queryReference ||
      getStoredValue([
        "payment_reference",
        "transaction_reference",
      ]);

    setPropertyId(resolvedPropertyId);
    // A property purchase must wait for the current price from the API.
    setAmount(queryType === "property_purchase" ? "" : resolvedAmount);
    setAuthoritativePropertyPrice(null);
    setPropertyPriceError("");
    setOriginalCurrency(queryType === "property_purchase" ? FALLBACK_CURRENCY : (context.currency || queryCurrency));
    setCurrency(context.currency || queryCurrency);
    setPropertyTitle(
      queryTitle ||
        context.propertyTitle ||
        localStorage.getItem("payment_property_title") ||
        localStorage.getItem("selected_property_title") ||
        "",
    );
    setPaymentType(queryType);
    setReference(resolvedReference);

    const initialize = async () => {
      setLoading(false);

      if (resolvedReference) {
        await verifyPayment(resolvedReference);

        if (
          searchParams.has("reference") ||
          searchParams.has("trxref")
        ) {
          const nextParams = new URLSearchParams(searchParams);

          nextParams.delete("reference");
          nextParams.delete("trxref");

          setSearchParams(nextParams, {
            replace: true,
          });
        }

        return;
      }

      await loadTransactionHistory();
      await loadAdminSummary();
    };

    void initialize();
  }, [
    loadAdminSummary,
    loadTransactionHistory,
    searchParams,
    setSearchParams,
    verifyPayment,
  ]);

  useEffect(() => {
    let cancelled = false;

    if (!propertyId.trim() || paymentType !== "property_purchase") {
      setAuthoritativePropertyPrice(null);
      setPropertyPriceLoading(false);
      setPropertyPriceError("");
      return;
    }

    setAuthoritativePropertyPrice(null);
    setOriginalAmount("");
    setAmount("");
    setPropertyPriceLoading(true);
    setPropertyPriceError("");

    const loadAuthoritativePropertyPrice = async () => {
      try {
        const response = await fetchPropertyDetails(propertyId.trim());
        if (cancelled) return;

        const property = response.data;
        const price = Number(property.price);

        if (
          property.id !== propertyId.trim() ||
          property.price === undefined ||
          property.price === null ||
          String(property.price).trim() === "" ||
          !Number.isFinite(price) ||
          price <= 0
        ) {
          throw new Error(
            "The property has no valid current price. Checkout is unavailable.",
          );
        }

        setAuthoritativePropertyPrice(price);
        setOriginalAmount(String(price));
        setAmount(String(price));
        setOriginalCurrency(FALLBACK_CURRENCY);

        if (property.property_title) {
          setPropertyTitle(property.property_title);
        }

        // Keep the stored checkout amount aligned with the fetched price.
        localStorage.setItem("payment_amount", String(price));
        localStorage.setItem("payment_property_id", property.id);
        localStorage.setItem(
          "payment_property_title",
          property.property_title || "Property",
        );
      } catch (requestError) {
        if (cancelled) return;

        setAuthoritativePropertyPrice(null);
        setOriginalAmount("");
        setAmount("");
        setPropertyPriceError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to verify the current property price. Please try again.",
        );
      } finally {
        if (!cancelled) setPropertyPriceLoading(false);
      }
    };

    void loadAuthoritativePropertyPrice();

    return () => {
      cancelled = true;
    };
  }, [propertyId, paymentType]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTransactionHistory();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [loadTransactionHistory]);

  useEffect(() => {
    const sourceAmount = Number(originalAmount);

    if (
      !originalAmount.trim() ||
      !Number.isFinite(sourceAmount) ||
      sourceAmount <= 0
    ) {
      setConvertedAmount(null);
      setExchangeRate(null);
      setFxError("");
      setFxLoading(false);
      return;
    }

    if (originalCurrency === currency) {
      setConvertedAmount(sourceAmount);
      setExchangeRate(1);
      setFxError("");
      setFxLoading(false);
      return;
    }

    const controller = new AbortController();

    const convertCurrency = async () => {
      setFxLoading(true);
      setFxError("");
      setConvertedAmount(null);
      setExchangeRate(null);

      try {
        const response = await fetch(
          `https://open.er-api.com/v6/latest/${encodeURIComponent(originalCurrency)}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("The exchange-rate service is temporarily unavailable.");
        }

        const payload = (await response.json()) as {
          result?: string;
          rates?: Record<string, number>;
        };

        const rate = Number(payload.rates?.[currency]);

        if (
          payload.result !== "success" ||
          !Number.isFinite(rate) ||
          rate <= 0
        ) {
          throw new Error(
            `A valid ${originalCurrency} to ${currency} exchange rate was not returned.`,
          );
        }

        setExchangeRate(rate);
        setConvertedAmount(
          Math.round((sourceAmount * rate + Number.EPSILON) * 100) / 100,
        );
      } catch (conversionError) {
        if (controller.signal.aborted) return;

        setFxError(
          conversionError instanceof Error
            ? conversionError.message
            : "Unable to retrieve the exchange rate.",
        );
        setConvertedAmount(null);
      } finally {
        if (!controller.signal.aborted) {
          setFxLoading(false);
        }
      }
    };

    void convertCurrency();

    return () => controller.abort();
  }, [originalAmount, originalCurrency, currency]);

  const initializePayment = async () => {
    setError("");
    setSuccess("");
    setPaymentInitialized(null);

    if (isPropertyPayment && propertyPriceLoading) {
      setError("Please wait while the current property price is verified.");
      return;
    }

    if (isPropertyPayment && authoritativePropertyPrice === null) {
      setError(
        propertyPriceError ||
          "The current property price could not be verified. Please retry before paying.",
      );
      return;
    }

    const numericAmount = isPropertyPayment
      ? Number(authoritativePropertyPrice)
      : Number(amount);
    const chargeCurrency = isPropertyPayment
      ? FALLBACK_CURRENCY
      : currency;

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (!propertyId.trim()) {
      setError("Property ID is required for a property purchase.");
      return;
    }


    setPaying(true);

    try {
      const response = await api("/payment/initialize-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: numericAmount,
          type: paymentType,
          property_id: propertyId.trim(),
          currency: chargeCurrency,
          callback_url: callbackUrl,
        }),
      });

      const result = unwrap(
        response as ApiEnvelope<PaymentInitResponse>,
      );

      setPaymentInitialized(result ?? null);

      if (result?.reference) {
        setReference(result.reference);
        localStorage.setItem(
          "payment_reference",
          result.reference,
        );
      }

      if (result?.authorization_url) {
        localStorage.setItem(
          "payment_property_id",
          propertyId.trim(),
        );

        localStorage.setItem(
          "payment_amount",
          String(numericAmount),
        );

        localStorage.setItem(
          "payment_property_title",
          propertyTitle,
        );

        window.location.assign(result.authorization_url);
        return;
      }

      setSuccess(
        result?.message ??
          "Payment initialized successfully, but no authorization URL was returned.",
      );
    } catch (requestError) {
      console.error("Payment initialization failed:", requestError);

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to initialize payment. Please try again.",
      );
    } finally {
      setPaying(false);
    }
  };

  const refresh = async () => {
    setError("");
    setSuccess("");

    await Promise.all([
      loadTransactionHistory(),
      loadAdminSummary(),
    ]);
  };

  const filteredTransactions = useMemo(() => {
    return transactions;
  }, [transactions]);

  const hasPaymentContext =
    Boolean(propertyId) || Boolean(amount) || Boolean(propertyTitle);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-8">
        <div className="mx-auto flex min-h-[70vh] max-w-7xl items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-[#00366c]">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p className="text-sm font-semibold">
              Preparing payment...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-10">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Payment
            </h1>

            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Securely pay for your property and track the transaction
              through verification and escrow.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c] hover:text-[#00366c]"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                historyLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Payment error</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Payment update</p>
              <p className="mt-1">{success}</p>
            </div>
          </div>
        )}

        {verification && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-6 w-6 text-[#00366c]" />
                <div>
                  <h2 className="font-bold text-[#00366c]">
                    Payment verified
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {verification.message ??
                      "The payment verification request was completed."}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reference
                </p>
                <p className="break-all font-mono text-sm font-bold text-[#00366c]">
                  {verification.reference ?? reference}
                </p>
              </div>
            </div>
          </div>
        )}

        {hasPaymentContext && (
          <section className="mb-6 grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#00366c]">
                  <CreditCard className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Make a payment
                  </h2>
                  <p className="text-sm text-slate-500">
                    You will be redirected to Paystack to complete payment.
                  </p>
                </div>
              </div>

              {propertyTitle && (
                <div className="mb-5 rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Property
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {propertyTitle}
                  </p>

                  {propertyId && (
                    <p className="mt-1 break-all font-mono text-xs text-slate-500">
                      {propertyId}
                    </p>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">
                    Amount
                  </span>

                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={
                      isPropertyPayment && convertedAmount !== null
                        ? String(convertedAmount)
                        : amount
                    }
                    onChange={(event) => {
                    if (!isPropertyPayment && !searchParams.has("amount")) {
                      setAmount(event.target.value);
                    }
                  }}
                  readOnly={isPropertyPayment || searchParams.has("amount")}
                  aria-readonly={isPropertyPayment || searchParams.has("amount")}
                  placeholder="Enter amount"
                  className={`w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100 ${
                      isPropertyPayment || searchParams.has("amount")
                        ? "cursor-not-allowed bg-slate-100"
                        : "bg-white"
                    }`}
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">
                    {isPropertyPayment ? "Display currency (estimate only)" : "Currency"}
                  </span>

                  <select
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="NGN">NGN — Nigerian Naira</option>
                    <option value="USD">USD — US Dollar</option>
                    <option value="GHS">GHS — Ghanaian Cedi</option>
                    <option value="ZAR">ZAR — South African Rand</option>
                    <option value="KES">KES — Kenyan Shilling</option>
                    <option value="XOF">XOF — West African CFA Franc</option>
                  </select>
                </label>
              </div>

              {isPropertyPayment && (
                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
                  {propertyPriceLoading && (
                    <p className="mb-2 text-blue-800">
                      Verifying the current property price…
                    </p>
                  )}
                  {propertyPriceError && (
                    <p role="alert" className="mb-2 font-semibold text-red-700">
                      {propertyPriceError}
                    </p>
                  )}
                  <p className="font-semibold text-slate-800">
                    Original property price: {formatMoney(originalAmount, originalCurrency)}
                  </p>

                  {fxLoading && (
                    <p className="mt-1 text-slate-600">
                      Retrieving the latest available exchange rate…
                    </p>
                  )}

                  {!fxLoading && exchangeRate !== null && (
                    <p className="mt-1 text-slate-600">
                      Exchange rate: 1 {originalCurrency} = {exchangeRate.toLocaleString(undefined, {
                        maximumFractionDigits: 6,
                      })} {currency}
                    </p>
                  )}

                  {fxError && (
                    <p role="alert" className="mt-2 font-medium text-red-700">
                      {fxError}
                    </p>
                  )}

                  <p className="mt-2 text-xs leading-5 text-slate-600">
                    The converted amount is calculated using an external exchange-rate service.
                    Rates may change. Confirm the amount and currency supported by your payment
                    account before charging the customer.
                  </p>
                </div>
              )}

              {isPropertyPayment && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-emerald-900">
                    Actual amount to be charged
                  </p>
                  <p className="mt-1 text-xl font-bold text-emerald-900">
                    {formatMoney(originalAmount, FALLBACK_CURRENCY)}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800">
                    Property checkout is charged in NGN. Changing the display
                    currency only changes the estimated equivalent shown above;
                    it does not change the amount charged.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">
                    Property ID
                  </span>

                  <input
                    type="text"
                    value={propertyId}
                    onChange={(event) => {
                      if (!isPropertyPayment) {
                        setPropertyId(event.target.value);
                      }
                    }}
                    readOnly={isPropertyPayment}
                    aria-readonly={isPropertyPayment}
                    placeholder="Property UUID"
                    className={`w-full rounded-xl border border-slate-200 px-4 py-3 font-mono text-sm text-slate-900 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100 ${
                      isPropertyPayment
                        ? "cursor-not-allowed bg-slate-100"
                        : "bg-white"
                    }`}
                  />
                </label>
              </div>

              <div className="mt-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">
                    Payment type
                  </span>

                  <select
                    value={paymentType}
                    onChange={(event) => {
                      if (!isPropertyPayment) {
                        setPaymentType(event.target.value);
                      }
                    }}
                    disabled={isPropertyPayment}
                    className={`w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100 ${
                      isPropertyPayment
                        ? "cursor-not-allowed bg-slate-100"
                        : "bg-white"
                    }`}
                  >
                    <option value="property_purchase">
                      Property purchase
                    </option>
                    <option value="investment">
                      Investment
                    </option>
                    <option value="rent">
                      Rent
                    </option>
                    <option value="service">
                      Service payment
                    </option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                disabled={
                  paying ||
                  (isPropertyPayment &&
                    (propertyPriceLoading || authoritativePropertyPrice === null))
                }
                onClick={() => void initializePayment()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {paying ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Initializing payment...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-5 w-5" />
                    Pay{" "}
                    {amount
                      ? formatMoney(
                          isPropertyPayment ? originalAmount : amount,
                          isPropertyPayment ? FALLBACK_CURRENCY : currency,
                        )
                      : "securely"}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              {paymentInitialized?.authorization_url && (
                <a
                  href={paymentInitialized.authorization_url}
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
                >
                  Continue to Paystack
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-[#00366c] p-6 text-white shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                <LockKeyhole className="h-6 w-6" />
              </div>

              <h2 className="mt-5 text-xl font-bold">
                Secure payment
              </h2>

              <p className="mt-2 text-sm leading-6 text-blue-100">
                Your payment is initialized through the DomyHeritage
                backend and completed securely through Paystack.
              </p>

              <div className="mt-6 space-y-4">
                <div className="flex gap-3">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-[#ffc641]" />
                  <div>
                    <p className="text-sm font-semibold">
                      Payment verification
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-100">
                      Successful payments are verified before funds are
                      moved into escrow.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <WalletCards className="h-5 w-5 shrink-0 text-[#ffc641]" />
                  <div>
                    <p className="text-sm font-semibold">
                      Escrow protection
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-100">
                      Verified property payments can enter the platform's
                      escrow workflow.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <FileText className="h-5 w-5 shrink-0 text-[#ffc641]" />
                  <div>
                    <p className="text-sm font-semibold">
                      Transaction record
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-100">
                      Your authenticated transaction history remains
                      available below.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {!hasPaymentContext && (
          <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#00366c]">
                <CreditCard className="h-8 w-8" />
              </div>

              <h2 className="mt-5 text-xl font-bold text-slate-900">
                Start a payment from a property or checkout
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                Select a property or checkout item first. The selected
                property and amount can then be passed into this payment
                page automatically.
              </p>

              <button
                type="button"
                onClick={() => navigate("/property-marketplace")}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                Browse properties
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {isAdmin && (
          <section className="mb-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Payment overview
                </h2>
                <p className="text-sm text-slate-500">
                  Administrative payment and transaction statistics.
                </p>
              </div>

              {summaryLoading && (
                <Loader2 className="h-5 w-5 animate-spin text-[#00366c]" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: "Total",
                  value: summary?.total_transactions ?? 0,
                },
                {
                  label: "Completed",
                  value: summary?.completed ?? 0,
                },
                {
                  label: "Pending",
                  value: summary?.pending ?? 0,
                },
                {
                  label: "Escrow",
                  value: summary?.in_escrow ?? 0,
                },
                {
                  label: "Disputed",
                  value: summary?.disputed ?? 0,
                },
                {
                  label: "Failed",
                  value: summary?.failed ?? 0,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-[#00366c]">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  Transaction history
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review your recent payment activity and statuses.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search transactions..."
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_escrow">In escrow</option>
                  <option value="completed">Completed</option>
                  <option value="disputed">Disputed</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>
          </div>

          {historyLoading ? (
            <div className="flex min-h-56 items-center justify-center">
              <div className="flex items-center gap-3 text-sm font-semibold text-[#00366c]">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading transactions...
              </div>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
              <FileText className="h-10 w-10 text-slate-300" />
              <h3 className="mt-4 font-bold text-slate-800">
                No transactions found
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Your authenticated payment transactions will appear here
                after they are created.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredTransactions.map((transaction, index) => {
                const status = transaction.status ?? "pending";
                const StatusIcon = getStatusIcon(status);

                const primaryImage =
                  transaction.property?.images?.find(
                    (image) => image.is_primary,
                  )?.url ??
                  transaction.property?.images?.[0]?.url;

                return (
                  <div
                    key={
                      transaction.id ??
                      transaction.reference ??
                      `${transaction.created_at}-${index}`
                    }
                    className="p-5 transition hover:bg-slate-50 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 gap-4">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={
                              transaction.property?.property_title ??
                              transaction.property?.title ??
                              "Property"
                            }
                            className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <CreditCard className="h-6 w-6" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-bold text-slate-900">
                              {transaction.property?.property_title ??
                                transaction.property?.title ??
                                transaction.type ??
                                "Payment transaction"}
                            </h3>

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ${getStatusClasses(
                                status,
                              )}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" />
                              {status.replace("_", " ")}
                            </span>
                          </div>

                          <p className="mt-1 text-sm text-slate-500">
                            {transaction.property?.city
                              ? `${transaction.property.city}${
                                  transaction.property.state
                                    ? `, ${transaction.property.state}`
                                    : ""
                                }`
                              : transaction.type?.replace(
                                  "_",
                                  " ",
                                )}
                          </p>

                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                            <span>
                              {formatDate(transaction.created_at)}
                            </span>

                            {transaction.reference && (
                              <span className="break-all font-mono">
                                {transaction.reference}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-6 lg:block lg:min-w-[170px] lg:text-right">
                        <div>
                          <p className="text-lg font-bold text-[#00366c]">
                            {formatMoney(
                              transaction.amount,
                              transaction.currency,
                            )}
                          </p>

                          <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">
                            {transaction.currency ?? FALLBACK_CURRENCY}
                          </p>
                        </div>

                        {transaction.id && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/payment-tracking?transaction_id=${encodeURIComponent(
                                  transaction.id ?? "",
                                )}`,
                              )
                            }
                            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#00366c] hover:underline"
                          >
                            Track payment
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {reference && (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Current payment reference
                </p>
                <p className="mt-1 break-all font-mono text-sm font-bold text-[#00366c]">
                  {reference}
                </p>

                {escrowTransactionId && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/escrow-payment-tracking?transactionId=${encodeURIComponent(
                          escrowTransactionId,
                        )}`,
                      )
                    }
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                  >
                    Track escrow
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>

              {verifying ? (
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void verifyPayment(reference)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
                >
                  <RefreshCw className="h-4 w-4" />
                  Verify again
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Payment;
