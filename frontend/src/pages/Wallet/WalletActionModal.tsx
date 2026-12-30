import { useMemo, useState } from "react";
import api from "../../services/api";
import type { WalletApiData } from "./types";

type Action = "deposit" | "withdraw" | "exchange";

interface Props {
  action: Action;
  wallet: WalletApiData;
  hasBankAccount: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface ApiResponse<T = Record<string, unknown>> {
  success: boolean;
  data?: T;
  message?: string;
}

interface DepositResult {
  authorization_url?: string;
  reference?: string;
  message?: string;
}

interface ActionResult {
  message?: string;
  status?: string;
  reference?: string;
  group_reference?: string;
  balance?: string;
  [key: string]: unknown;
}

type ExchangeQuote = Record<string, unknown>;

const errorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    const apiError = error as Error & {
      data?: {
        message?: string | string[];
        error?: string;
      };
    };

    const message = apiError.data?.message;

    if (Array.isArray(message)) return message.join(", ");
    if (typeof message === "string" && message) return message;
    if (apiError.data?.error) return apiError.data.error;

    return error.message;
  }

  return "The request could not be completed.";
};

const formatAmount = (value: unknown, currency: string): string => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

const getQuoteValue = (
  quote: ExchangeQuote,
  keys: string[],
): unknown => {
  for (const key of keys) {
    if (quote[key] !== undefined && quote[key] !== null) {
      return quote[key];
    }
  }

  return undefined;
};

export default function WalletActionModal({
  action,
  wallet,
  hasBankAccount,
  onClose,
  onSuccess,
}: Props) {
  const currencies = Array.isArray(wallet.supported_currencies)
    ? wallet.supported_currencies
    : [];

  const initialCurrency =
    action === "withdraw"
      ? "NGN"
      : wallet.default_currency || currencies[0] || "NGN";

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(initialCurrency);
  const [targetCurrency, setTargetCurrency] = useState(
    currencies.find((item) => item !== initialCurrency) || "",
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<ExchangeQuote | null>(null);

  const numericAmount = Number(amount);

  const availableBalance = useMemo(() => {
    const balance = wallet.balances?.find(
      (item) => item.currency === currency,
    );

    return Math.max(0, Number(balance?.balance) || 0);
  }, [wallet.balances, currency]);

  const minimumAmount =
    action === "withdraw"
      ? 500
      : action === "deposit" && currency === "NGN"
        ? 100
        : action === "deposit" && currency === "USD"
          ? 1
          : 0.01;

  const insufficientBalance =
    (action === "withdraw" || action === "exchange") &&
    Number.isFinite(numericAmount) &&
    numericAmount > availableBalance;

  const submitDeposit = async () => {
    const callbackUrl =
      `${window.location.origin}${window.location.pathname}` +
      "?wallet_action=deposit";

    const response = await api<ApiResponse<DepositResult>>(
      "/wallet/deposit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          currency,
          callback_url: callbackUrl,
        }),
      },
    );

    const authorizationUrl = response.data?.authorization_url;

    if (!response.success || !authorizationUrl) {
      throw new Error(
        response.message || "Unable to initialize your deposit.",
      );
    }

    window.location.assign(authorizationUrl);
  };

  const submitWithdrawal = async () => {
    if (!wallet.can_withdraw) {
      throw new Error(
        "Complete the required identity verification before withdrawing.",
      );
    }

    if (!hasBankAccount) {
      throw new Error("Add and verify your payout bank account first.");
    }

    if (currency !== "NGN") {
      throw new Error("Withdrawals are currently supported in NGN only.");
    }

    if (numericAmount > availableBalance) {
      throw new Error("Insufficient available NGN wallet balance.");
    }

    const response = await api<ApiResponse<ActionResult>>(
      "/wallet/withdraw",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: numericAmount }),
      },
    );

    if (!response.success) {
      throw new Error(
        response.message || "Unable to initiate your withdrawal.",
      );
    }

    const result = response.data;
    const status = result?.status;

    onSuccess(
      result?.message ||
        (status === "pending"
          ? "Your withdrawal is being processed. You can monitor its status in your transaction history."
          : `Withdrawal submitted. Reference: ${result?.reference || "Processing"}`),
    );
  };

  const getQuote = async (): Promise<ExchangeQuote> => {
    const query = new URLSearchParams({
      from_currency: currency,
      to_currency: targetCurrency,
      amount: String(numericAmount),
    });

    const response = await api<ApiResponse<ExchangeQuote>>(
      `/wallet/exchange/quote?${query.toString()}`,
    );

    if (!response.success || !response.data) {
      throw new Error(
        response.message || "Unable to retrieve the exchange quote.",
      );
    }

    const nestedQuote = response.data.quote;

    const actualQuote =
      nestedQuote &&
      typeof nestedQuote === "object" &&
      !Array.isArray(nestedQuote)
        ? (nestedQuote as ExchangeQuote)
        : response.data;

    setQuote(actualQuote);

    return actualQuote;
  };

  const submitExchange = async () => {
    if (currency === targetCurrency) {
      throw new Error("Choose two different currencies.");
    }

    if (!currencies.includes(currency) || !currencies.includes(targetCurrency)) {
      throw new Error("Choose currencies supported by your wallet.");
    }

    if (numericAmount > availableBalance) {
      throw new Error("Insufficient available wallet balance for this exchange.");
    }

    const response = await api<ApiResponse<ActionResult>>(
      "/wallet/exchange",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_currency: currency,
          to_currency: targetCurrency,
          amount: numericAmount,
        }),
      },
    );

    if (!response.success) {
      throw new Error(
        response.message || "Currency exchange failed.",
      );
    }

    onSuccess(
      response.data?.message ||
        `Your ${currency} to ${targetCurrency} exchange was submitted successfully. Reference: ${response.data?.group_reference || "Processing"}`,
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }

    if (numericAmount < minimumAmount) {
      setError(
        action === "withdraw"
          ? "The minimum withdrawal amount is ₦500."
          : action === "deposit" && currency === "NGN"
            ? "The minimum NGN deposit is ₦100."
            : action === "deposit" && currency === "USD"
              ? "The minimum USD deposit is $1."
              : `The minimum amount is ${minimumAmount}.`,
      );
      return;
    }

    if (
      (action === "withdraw" || action === "exchange") &&
      numericAmount > availableBalance
    ) {
      setError(
        `Insufficient balance. Your available ${currency} balance is ${formatAmount(availableBalance, currency)}.`,
      );
      return;
    }

    if (action === "exchange") {
      if (!targetCurrency || currency === targetCurrency) {
        setError("Choose two different supported currencies.");
        return;
      }
    }

    try {
      setLoading(true);

      if (action === "deposit") {
        await submitDeposit();
      } else if (action === "withdraw") {
        await submitWithdrawal();
      } else if (!quote) {
        await getQuote();
      } else {
        // Get a fresh quote immediately before executing the conversion.
        await getQuote();
        await submitExchange();
      }
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  const title =
    action === "deposit"
      ? "Fund your wallet"
      : action === "withdraw"
        ? "Withdraw funds"
        : "Exchange currencies";

  const submitLabel =
    action === "deposit"
      ? "Continue to secure payment"
      : action === "withdraw"
        ? "Submit withdrawal"
        : quote
          ? "Confirm exchange"
          : "Get exchange quote";

  const receivedAmount = quote
    ? getQuoteValue(quote, [
        "to_amount",
        "receive_amount",
        "received_amount",
        "converted_amount",
        "output_amount",
        "amount_received",
        "destination_amount",
      ])
    : undefined;

  const exchangeRate = quote
    ? getQuoteValue(quote, [
        "rate",
        "exchange_rate",
        "conversion_rate",
      ])
    : undefined;

  const exchangeFee = quote
    ? getQuoteValue(quote, [
        "fee",
        "exchange_fee",
        "transaction_fee",
        "total_fee",
      ])
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-action-title"
        className="my-auto w-full max-w-lg rounded-[20px] bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="wallet-action-title"
              className="text-xl font-bold text-[#00366c]"
            >
              {title}
            </h2>

            <p className="mt-1 text-sm text-[#737782]">
              {action === "deposit"
                ? "Choose an amount to add to your wallet."
                : action === "withdraw"
                  ? "Send eligible wallet funds to your saved bank account."
                  : "Convert funds between supported wallet currencies."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close"
            className="rounded-lg p-2 text-[#737782] hover:bg-[#f2f4f8] disabled:opacity-50"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {(action === "withdraw" || action === "exchange") && (
          <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-xs font-medium text-[#52647a]">
              Available {currency} balance
            </p>
            <p className="mt-1 text-lg font-bold text-[#00366c]">
              {formatAmount(availableBalance, currency)}
            </p>
          </div>
        )}

        {action === "withdraw" && !wallet.can_withdraw && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Withdrawals are unavailable until your account meets the backend's
            KYC and payout eligibility requirements.
          </div>
        )}

        {action === "withdraw" && !hasBankAccount && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            You need to add and verify a payout bank account before withdrawing.
          </div>
        )}

        {action === "withdraw" && availableBalance <= 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            There is currently no funds in your wallet.
          </div>
        )}

        {action === "exchange" && currencies.length < 2 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Currency exchange requires at least two supported wallet currencies.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="wallet-action-amount"
              className="text-sm font-semibold text-[#30343b]"
            >
              Amount
            </label>

            <input
              id="wallet-action-amount"
              type="number"
              min={minimumAmount}
              step="0.01"
              required
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setQuote(null);
                setError("");
              }}
              placeholder="0.00"
              disabled={loading}
              className="min-h-12 w-full rounded-xl border border-[#c2c6d2] px-4 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="wallet-action-currency"
              className="text-sm font-semibold text-[#30343b]"
            >
              {action === "exchange" ? "From currency" : "Currency"}
            </label>

            <select
              id="wallet-action-currency"
              value={currency}
              onChange={(event) => {
                setCurrency(event.target.value);
                setQuote(null);
                setError("");
              }}
              disabled={loading || action === "withdraw"}
              className="min-h-12 w-full rounded-xl border border-[#c2c6d2] bg-white px-4 text-sm outline-none focus:border-[#00366c]"
            >
              {(action === "withdraw" ? ["NGN"] : currencies).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {action === "exchange" && (
            <div className="space-y-2">
              <label
                htmlFor="wallet-target-currency"
                className="text-sm font-semibold text-[#30343b]"
              >
                To currency
              </label>

              <select
                id="wallet-target-currency"
                value={targetCurrency}
                onChange={(event) => {
                  setTargetCurrency(event.target.value);
                  setQuote(null);
                  setError("");
                }}
                disabled={loading}
                className="min-h-12 w-full rounded-xl border border-[#c2c6d2] bg-white px-4 text-sm outline-none focus:border-[#00366c]"
              >
                {currencies
                  .filter((item) => item !== currency)
                  .map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {insufficientBalance && (
            <p className="text-sm text-red-600">
              Insufficient balance. Available:{" "}
              {formatAmount(availableBalance, currency)}.
            </p>
          )}

          {quote && action === "exchange" && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-sm font-semibold text-[#00366c]">
                Exchange quote
              </p>

              <div className="mt-3 space-y-3 text-sm text-[#424751]">
                <div className="flex justify-between gap-3">
                  <span>You'll exchange</span>
                  <strong>{formatAmount(numericAmount, currency)}</strong>
                </div>

                {receivedAmount !== undefined && (
                  <div className="flex justify-between gap-3">
                    <span>You'll receive</span>
                    <strong className="text-[#087443]">
                      {formatAmount(receivedAmount, targetCurrency)}
                    </strong>
                  </div>
                )}

                {exchangeRate !== undefined && (
                  <div className="flex justify-between gap-3">
                    <span>Exchange rate</span>
                    <strong>
                      {String(exchangeRate)}
                    </strong>
                  </div>
                )}

                {exchangeFee !== undefined && (
                  <div className="flex justify-between gap-3">
                    <span>Exchange fee</span>
                    <strong>{String(exchangeFee)}</strong>
                  </div>
                )}

                {receivedAmount === undefined &&
                  exchangeRate === undefined &&
                  exchangeFee === undefined && (
                    <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
                      {JSON.stringify(quote, null, 2)}
                    </pre>
                  )}
              </div>

              <p className="mt-4 text-xs leading-5 text-[#52647a]">
                Review the quote and select Confirm exchange to execute the
                conversion. The backend validates and processes the transaction.
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-[#e6eaf0] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="min-h-11 rounded-xl border border-[#c2c6d2] px-5 py-2.5 text-sm font-semibold text-[#424751] hover:bg-[#f7f9fc] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                loading ||
                !amount ||
                numericAmount <= 0 ||
                insufficientBalance ||
                (action === "withdraw" &&
                  (!wallet.can_withdraw ||
                    !hasBankAccount ||
                    availableBalance <= 0)) ||
                (action === "exchange" &&
                  (currencies.length < 2 ||
                    !targetCurrency ||
                    currency === targetCurrency))
              }
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {loading ? "Please wait..." : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
