import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../../services/api";

import BalanceHero from "./components/BalanceHero";
import TransactionFilters, {
  type TransactionFilter,
} from "./components/TransactionFilters";
import TransactionList from "./components/TransactionList";
import WalletGrid from "./components/WalletGrid";
import WalletActionModal from "./WalletActionModal";

import type {
  TransactionApiItem,
  TransactionsApiResponse,
  WalletAccount,
  WalletApiData,
  WalletApiResponse,
  WalletTransaction,
} from "./types";

interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

interface PayoutBank {
  name: string;
  code: string;
  slug: string;
}

interface PayoutBanksResponse {
  success: boolean;
  data: PayoutBank[];
  message?: string;
}

interface PayoutBankDetails {
  has_bank_account: boolean;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
}

interface PayoutBankDetailsResponse {
  success: boolean;
  data: PayoutBankDetails;
  message?: string;
}

interface AddPayoutBankResponse {
  success: boolean;
  data?: {
    message?: string;
    bank_details?: {
      bank_name: string;
      account_number: string;
      account_name: string;
    };
  };
  message?: string;
}

const getApiErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (error instanceof Error && error.message) {
    const apiError = error as ApiError;

    if (apiError.data && typeof apiError.data === "object") {
      const data = apiError.data as {
        message?: string | string[];
        error?: string;
      };

      if (Array.isArray(data.message)) {
        return data.message.join(", ");
      }

      if (typeof data.message === "string" && data.message) {
        return data.message;
      }

      if (typeof data.error === "string" && data.error) {
        return data.error;
      }
    }

    return error.message;
  }

  if (error && typeof error === "object") {
    const response = error as {
      message?: string | string[];
      error?: string;
      data?: {
        message?: string | string[];
        error?: string;
      };
    };

    const message =
      response.data?.message ??
      response.data?.error ??
      response.message ??
      response.error;

    if (Array.isArray(message)) {
      return message.join(", ");
    }

    if (typeof message === "string" && message) {
      return message;
    }
  }

  return fallback;
};

const formatTransactionType = (type: string) => {
  if (!type) {
    return "Transaction";
  }

  return type.replace(/[_-]/g, " ").replace(/\b\w/g, (character) =>
    character.toUpperCase(),
  );
};

const getTransactionIcon = (type: string) => {
  const normalizedType = type.toLowerCase();

  if (
    normalizedType.includes("deposit") ||
    normalizedType.includes("credit") ||
    normalizedType.includes("fund")
  ) {
    return "account_balance";
  }

  if (
    normalizedType.includes("property") ||
    normalizedType.includes("purchase") ||
    normalizedType.includes("investment")
  ) {
    return "domain";
  }

  if (
    normalizedType.includes("dividend") ||
    normalizedType.includes("income")
  ) {
    return "payments";
  }

  if (
    normalizedType.includes("refund") ||
    normalizedType.includes("receive")
  ) {
    return "currency_exchange";
  }

  if (
    normalizedType.includes("withdraw") ||
    normalizedType.includes("debit")
  ) {
    return "arrow_upward";
  }

  if (normalizedType.includes("transfer")) {
    return "swap_horiz";
  }

  if (
    normalizedType.includes("fee") ||
    normalizedType.includes("charge")
  ) {
    return "sell";
  }

  return "receipt_long";
};

const getTransactionStatus = (
  status: string,
): WalletTransaction["status"] => {
  const normalizedStatus = status.toLowerCase();

  if (
    normalizedStatus === "success" ||
    normalizedStatus === "successful"
  ) {
    return "success";
  }

  if (normalizedStatus === "completed") {
    return "completed";
  }

  if (normalizedStatus === "pending") {
    return "pending";
  }

  if (normalizedStatus === "processing") {
    return "processing";
  }

  if (normalizedStatus === "failed") {
    return "failed";
  }

  if (normalizedStatus === "reversed") {
    return "reversed";
  }

  if (
    normalizedStatus === "cancelled" ||
    normalizedStatus === "canceled"
  ) {
    return "cancelled";
  }

  if (normalizedStatus === "refunded") {
    return "refunded";
  }

  if (normalizedStatus === "disputed") {
    return "disputed";
  }

  if (
    normalizedStatus === "in_escrow" ||
    normalizedStatus === "escrow"
  ) {
    return "in_escrow";
  }

  return "unknown";
};

const formatTransactionDate = (date: string) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsedDate);
};

const extractWallet = (response: WalletApiResponse): WalletApiData => {
  if (!response.success || !response.data) {
    throw new Error("The server did not return valid wallet information.");
  }

  return response.data;
};

const extractTransactions = (
  response: TransactionsApiResponse,
): TransactionApiItem[] => {
  if (!response.success || !response.data) {
    throw new Error("The server did not return valid transaction history.");
  }

  return Array.isArray(response.data.data) ? response.data.data : [];
};

const mapTransaction = (
  transaction: TransactionApiItem,
): WalletTransaction => {
  const direction = transaction.direction;
  const reference = transaction.reference || transaction.id;

  return {
    id: transaction.id,
    title: transaction.description || formatTransactionType(transaction.type),
    description: [
      formatTransactionDate(transaction.created_at),
      reference,
      transaction.failure_reason,
    ].filter(Boolean).join(" • "),
    amount: Number(transaction.amount) || 0,
    currency: transaction.currency,
    reference,
    createdAt: transaction.created_at,
    direction,
    type: direction,
    status: getTransactionStatus(transaction.status),
    icon: getTransactionIcon(transaction.type),
    iconTone: direction === "in" ? "primary" : "secondary",
  };
};

export default function Wallet() {
  const navigate = useNavigate();

  const [filter, setFilter] = useState<TransactionFilter>("all");

  const [wallet, setWallet] = useState<WalletApiData | null>(null);

  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);


  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [banks, setBanks] = useState<PayoutBank[]>([]);

  const [banksLoading, setBanksLoading] = useState(false);

  const [bankDetails, setBankDetails] =
    useState<PayoutBankDetails | null>(null);

  const [bankDetailsLoading, setBankDetailsLoading] = useState(false);

  const [bankSectionError, setBankSectionError] = useState<string | null>(
    null,
  );

  const [showBankForm, setShowBankForm] = useState(false);

  const [selectedBankCode, setSelectedBankCode] = useState("");

  const [accountNumber, setAccountNumber] = useState("");

  const [savingBank, setSavingBank] = useState(false);

  const [bankSuccess, setBankSuccess] = useState<string | null>(null);
  const [walletAction, setWalletAction] = useState<
    "deposit" | "withdraw" | "exchange" | null
  >(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [selectedWallet, setSelectedWallet] =
    useState<WalletAccount | null>(null);
  const [conversionCurrency, setConversionCurrency] = useState("USD");
  const [convertedBalance, setConvertedBalance] = useState<number | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [fxError, setFxError] = useState("");
  const processedDepositReference = useRef<string | null>(null);

  const loadWalletData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [walletResponse, transactionsResponse] = await Promise.all([
        api<WalletApiResponse>("/wallet"),
        api<TransactionsApiResponse>("/wallet/transactions?page=1&limit=20"),
      ]);

      const walletData = extractWallet(walletResponse);
      const transactionData = extractTransactions(transactionsResponse);

      setWallet(walletData);
      setTransactions(transactionData.map(mapTransaction));
    } catch (requestError) {
      console.error("Wallet integration failed:", requestError);

      setError(
        getApiErrorMessage(
          requestError,
          "Unable to load wallet information.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBanks = useCallback(async () => {
    try {
      setBanksLoading(true);
      setBankSectionError(null);

      const response = await api<PayoutBanksResponse>("/payout/banks");

      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("The server did not return a valid bank list.");
      }

      setBanks(response.data);
    } catch (requestError) {
      console.error("Unable to load payout banks:", requestError);

      setBankSectionError(
        getApiErrorMessage(requestError, "Unable to load supported banks."),
      );
    } finally {
      setBanksLoading(false);
    }
  }, []);

  const loadBankDetails = useCallback(async () => {
    try {
      setBankDetailsLoading(true);
      setBankSectionError(null);

      const response = await api<PayoutBankDetailsResponse>(
        "/payout/my-bank-details",
      );

      if (!response.success || !response.data) {
        throw new Error("The server did not return valid bank details.");
      }

      setBankDetails(response.data);
    } catch (requestError) {
      console.error("Unable to load saved payout account:", requestError);

      setBankSectionError(
        getApiErrorMessage(
          requestError,
          "Unable to load your saved payout bank account.",
        ),
      );
    } finally {
      setBankDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWalletData();
    void loadBanks();
    void loadBankDetails();
  }, [loadWalletData, loadBanks, loadBankDetails]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const action = url.searchParams.get("wallet_action");
    const reference =
      url.searchParams.get("reference") ||
      url.searchParams.get("trxref");

    if (action !== "deposit" || !reference) {
      return;
    }

    if (processedDepositReference.current === reference) {
      return;
    }

    processedDepositReference.current = reference;

    // Remove payment callback parameters while preserving unrelated query parameters.
    url.searchParams.delete("wallet_action");
    url.searchParams.delete("reference");
    url.searchParams.delete("trxref");

    window.history.replaceState(
      {},
      document.title,
      `${url.pathname}${url.search}${url.hash}`,
    );

    let active = true;

    const verifyDeposit = async () => {
      try {
        let verification:
          | { message?: string; status?: string; balance?: number }
          | undefined;

        // Verify immediately, then retry pending deposits every five seconds.
        for (let attempt = 0; attempt <= 12; attempt += 1) {
          const response = await api<{
            success: boolean;
            data?: {
              message?: string;
              status?: string;
              balance?: number;
            };
            message?: string;
          }>(
            `/wallet/deposit/verify/${encodeURIComponent(reference)}`,
          );

          if (!active) return;

          if (!response.success) {
            throw new Error(
              response.message || "Deposit verification failed.",
            );
          }

          verification = response.data;

          if (
            verification?.status === "completed" ||
            verification?.status === "failed"
          ) {
            break;
          }

          if (attempt < 12) {
            await new Promise((resolve) => setTimeout(resolve, 5000));
            if (!active) return;
          }
        }

        if (!active) return;

        if (verification?.status === "completed") {
          setActionNotice(
            verification.message || "Your deposit was successful.",
          );
        } else if (verification?.status === "failed") {
          setActionNotice(
            verification.message || "Your deposit could not be completed.",
          );
        } else {
          setActionNotice(
            "Your deposit is still being processed. Your wallet will update when payment confirmation is received.",
          );
        }

        await loadWalletData();
      } catch (requestError) {
        if (!active) return;

        setActionNotice(
          getApiErrorMessage(
            requestError,
            "We could not verify your deposit. Please refresh your wallet or contact support.",
          ),
        );

        await loadWalletData();
      }
    };

    void verifyDeposit();

    return () => {
      active = false;
    };
  }, [loadWalletData]);

  const walletAccounts = useMemo<WalletAccount[]>(() => {
    if (!wallet) {
      return [];
    }

    return wallet.balances.flatMap((item) => [
      {
        id: `main-${item.currency}`,
        name: `${item.currency} Main Wallet`,
        description: "Available wallet balance",
        balance: Number(item.balance) || 0,
        currency: item.currency,
        isActive: true,
        icon: "account_balance_wallet",
        tone: "primary" as const,
      },
      {
        id: `escrow-${item.currency}`,
        name: `${item.currency} Escrow Wallet`,
        description: "Funds currently held in escrow",
        balance: Number(item.escrow_held) || 0,
        currency: item.currency,
        isActive: true,
        icon: "lock",
        tone: "secondary" as const,
      },
    ]);
  }, [wallet]);

  const defaultCurrency = wallet?.default_currency || "NGN";

  const defaultBalance = wallet?.balances.find(
    (item) => item.currency === defaultCurrency,
  );

  const totalBalance = Number(defaultBalance?.balance) || 0;

  const sourceCurrency = selectedWallet?.currency ?? defaultCurrency;
  const sourceBalance = Number(
    selectedWallet?.balance ?? totalBalance,
  ) || 0;

  const conversionCurrencies = wallet?.supported_currencies ?? [];
  const availableConversionCurrencies = conversionCurrencies.filter(
    (currency) => currency !== sourceCurrency,
  );

  const targetCurrency = availableConversionCurrencies.includes(
    conversionCurrency,
  )
    ? conversionCurrency
    : availableConversionCurrencies[0] ?? "";

  useEffect(() => {
    if (!sourceCurrency || !targetCurrency || sourceBalance <= 0) {
      setConvertedBalance(null);
      setExchangeRate(null);
      setFxError("");
      setFxLoading(false);
      return;
    }

    if (sourceCurrency === targetCurrency) {
      setConvertedBalance(sourceBalance);
      setExchangeRate(1);
      setFxError("");
      setFxLoading(false);
      return;
    }

    const controller = new AbortController();

    const convertCurrency = async () => {
      setFxLoading(true);
      setFxError("");
      setConvertedBalance(null);
      setExchangeRate(null);

      try {
        const response = await fetch(
          `https://open.er-api.com/v6/latest/${encodeURIComponent(sourceCurrency)}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error(
            "The exchange-rate service is temporarily unavailable.",
          );
        }

        const payload = (await response.json()) as {
          result?: string;
          rates?: Record<string, number>;
        };

        const rate = Number(payload.rates?.[targetCurrency]);

        if (
          payload.result !== "success" ||
          !Number.isFinite(rate) ||
          rate <= 0
        ) {
          throw new Error(
            `A valid ${sourceCurrency} to ${targetCurrency} exchange rate was not returned.`,
          );
        }

        setExchangeRate(rate);
        setConvertedBalance(
          Math.round((sourceBalance * rate + Number.EPSILON) * 100) / 100,
        );
      } catch (conversionError) {
        if (controller.signal.aborted) return;

        setFxError(
          conversionError instanceof Error
            ? conversionError.message
            : "Unable to retrieve the exchange rate.",
        );
        setConvertedBalance(null);
      } finally {
        if (!controller.signal.aborted) {
          setFxLoading(false);
        }
      }
    };

    void convertCurrency();

    return () => controller.abort();
  }, [sourceBalance, sourceCurrency, targetCurrency]);

  const selectedBank = banks.find(
    (bank) => bank.code === selectedBankCode,
  );

  const handleAddBankAccount = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setBankSuccess(null);
    setBankSectionError(null);

    if (!selectedBank) {
      setBankSectionError("Please select your bank.");
      return;
    }

    const normalizedAccountNumber = accountNumber.trim();

    if (!/^\d{10}$/.test(normalizedAccountNumber)) {
      setBankSectionError("Enter a valid 10-digit Nigerian bank account number.");
      return;
    }

    if (bankDetails?.has_bank_account) {
      setBankSectionError(
        "A payout bank account is already saved to your profile.",
      );
      return;
    }

    try {
      setSavingBank(true);

      const response = await api<AddPayoutBankResponse>(
        "/payout/bank-account",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bank_name: selectedBank.name,
            bank_code: selectedBank.code,
            account_number: normalizedAccountNumber,
          }),
        },
      );

      if (!response.success) {
        throw new Error(
          response.message || "The server could not save your bank account.",
        );
      }

      const verifiedDetails = response.data?.bank_details;

      setBankDetails({
        has_bank_account: true,
        bank_name: verifiedDetails?.bank_name || selectedBank.name,
        bank_account_number:
          verifiedDetails?.account_number || normalizedAccountNumber,
        bank_account_name: verifiedDetails?.account_name || "",
      });

      setBankSuccess(
        response.data?.message || "Bank account added successfully.",
      );

      setAccountNumber("");
      setSelectedBankCode("");
      setShowBankForm(false);

      // Refresh from the server so the displayed account reflects saved data.
      await loadBankDetails();
    } catch (requestError) {
      console.error("Unable to add payout bank account:", requestError);

      setBankSectionError(
        getApiErrorMessage(
          requestError,
          "Unable to add your bank account. Please try again.",
        ),
      );
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeposit = () => {
    setActionNotice(null);
    setWalletAction("deposit");
  };

  const handleWithdraw = () => {
    setActionNotice(null);
    setWalletAction("withdraw");
  };

  const handleTransfer = () => {
    setActionNotice(null);
    setWalletAction("exchange");
  };

  const handleWalletClick = (account: WalletAccount) => {
    setSelectedWallet(account);
  };

  const handleWalletActionSuccess = async (message: string) => {
    setWalletAction(null);
    setActionNotice(message);
    setSelectedWallet(null);
    await loadWalletData();
  };

  if (loading) {
    return (
      <main className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-8 md:px-8 lg:px-12">
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#c2c6d2] border-t-[#00366c]" />
              <p className="mt-4 text-sm font-medium text-[#424751]">
                Loading wallet...
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-8 md:px-8 lg:px-12">
          <div className="rounded-[20px] border border-red-200 bg-red-50 px-6 py-10 text-center">
            <span className="material-symbols-outlined text-4xl text-red-500">
              error
            </span>

            <h2 className="mt-3 text-lg font-semibold text-red-800">
              Unable to load wallet
            </h2>

            <p className="mt-2 text-sm text-red-700">{error}</p>

            <button
              type="button"
              onClick={() => void loadWalletData()}
              className="mt-5 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              Try Again
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1280px] space-y-6 px-5 py-5 md:px-8 lg:px-12 lg:py-8">
        <BalanceHero
          balance={selectedWallet?.balance ?? totalBalance}
          currency={selectedWallet?.currency ?? defaultCurrency}
          monthlyChange={undefined}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
          onTransfer={handleTransfer}
          transferLabel="Exchange"
          withdrawDisabled={!wallet?.can_withdraw}
        />

        {wallet && (
          <section className="rounded-2xl border border-[#dce2eb] bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold text-[#00366c]">
                  Currency conversion
                </h3>
                <p className="mt-1 text-sm text-[#737782]">
                  View an estimated equivalent of your available wallet balance.
                </p>
              </div>

              <label className="flex flex-col gap-1 text-sm font-medium text-[#30343b]">
                Convert to
                <select
                  value={targetCurrency}
                  onChange={(event) =>
                    setConversionCurrency(event.target.value)
                  }
                  disabled={availableConversionCurrencies.length === 0}
                  className="min-w-36 rounded-lg border border-[#c2c6d2] bg-white px-3 py-2 outline-none focus:border-[#00366c]"
                >
                  {availableConversionCurrencies.length === 0 ? (
                    <option value="">No other currencies available</option>
                  ) : (
                    availableConversionCurrencies.map((currency) => (
                      <option key={currency} value={currency}>
                        {currency}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            <div className="mt-5 rounded-xl bg-[#f7f9fc] p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-[#737782]">
                Estimated converted balance
              </p>

              {fxLoading ? (
                <p className="mt-2 text-sm text-[#737782]">
                  Retrieving current exchange rate...
                </p>
              ) : fxError ? (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {fxError}
                </p>
              ) : convertedBalance !== null && targetCurrency ? (
                <>
                  <p className="mt-2 text-2xl font-bold text-[#00366c]">
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: targetCurrency,
                    }).format(convertedBalance)}
                  </p>
                  <p className="mt-2 text-xs text-[#737782]">
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: sourceCurrency,
                    }).format(sourceBalance)}
                    {" "} = {" "}
                    {exchangeRate?.toLocaleString(undefined, {
                      maximumFractionDigits: 6,
                    })}{" "}
                    {targetCurrency}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-[#737782]">
                  {sourceBalance <= 0
                    ? "There is currently no available balance to convert."
                    : "Select another supported currency to view its equivalent."}
                </p>
              )}
            </div>

            <p className="mt-3 text-xs text-[#737782]">
              This is an estimated conversion for display only. It does not
              exchange funds or change your actual wallet balance.
            </p>
          </section>
        )}

        {actionNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4 text-sm text-[#30343b]"
          >
            <p>{actionNotice}</p>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg p-1 hover:bg-[#f2f4f8]"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        )}

        {selectedWallet && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#dce2eb] bg-white p-4">
            <div>
              <p className="text-sm font-semibold text-[#00366c]">
                {selectedWallet.name}
              </p>
              <p className="mt-1 text-xs text-[#737782]">
                {selectedWallet.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedWallet(null)}
              className="text-sm font-semibold text-[#00366c]"
            >
              Clear selection
            </button>
          </div>
        )}

        <WalletGrid
          wallets={walletAccounts}
          onWalletClick={handleWalletClick}
        />

        {/* Payout Bank Account */}
        <section className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
          <div className="flex flex-col gap-4 border-b border-[#e6eaf0] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#eaf2fc]">
                <span className="material-symbols-outlined text-2xl text-[#00366c]">
                  account_balance
                </span>
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Payout Bank Account
                </h2>
                <p className="mt-1 text-sm text-[#737782]">
                  Manage the Nigerian bank account associated with your payouts.
                </p>
              </div>
            </div>

            {!bankDetailsLoading &&
              !bankDetails?.has_bank_account && (
                <button
                  type="button"
                  onClick={() => {
                    setBankSuccess(null);
                    setBankSectionError(null);
                    setShowBankForm((current) => !current);

                    if (banks.length === 0 && !banksLoading) {
                      void loadBanks();
                    }
                  }}
                  className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] sm:self-auto"
                >
                  <span className="material-symbols-outlined text-lg">
                    {showBankForm ? "close" : "add"}
                  </span>
                  {showBankForm ? "Cancel" : "Add Bank Account"}
                </button>
              )}
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {bankSectionError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <span className="material-symbols-outlined mt-0.5 text-lg">
                  error
                </span>

                <div className="min-w-0 flex-1">{bankSectionError}</div>

                <button
                  type="button"
                  onClick={() => setBankSectionError(null)}
                  aria-label="Dismiss error"
                  className="rounded-lg p-1 hover:bg-red-100"
                >
                  <span className="material-symbols-outlined text-lg">
                    close
                  </span>
                </button>
              </div>
            )}

            {bankSuccess && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
              >
                <span className="material-symbols-outlined text-lg">
                  check_circle
                </span>
                <p>{bankSuccess}</p>
              </div>
            )}

            {bankDetailsLoading ? (
              <div className="flex items-center gap-3 py-5 text-sm text-[#737782]">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#c2c6d2] border-t-[#00366c]" />
                Loading saved bank account...
              </div>
            ) : bankDetails?.has_bank_account ? (
              <div className="rounded-2xl border border-[#dce2eb] bg-[#f8faff] p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                      <span className="material-symbols-outlined text-xl text-[#00366c]">
                        account_balance
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wider text-[#737782]">
                        Saved payout account
                      </p>

                      <h3 className="mt-1 break-words text-lg font-bold text-[#00366c]">
                        {bankDetails.bank_name || "Bank account"}
                      </h3>

                      <p className="mt-1 break-all text-sm text-[#424751]">
                        Account number:{" "}
                        <span className="font-semibold">
                          {bankDetails.bank_account_number || "Not provided"}
                        </span>
                      </p>

                      {bankDetails.bank_account_name && (
                        <p className="mt-2 text-sm text-[#424751]">
                          Account name:{" "}
                          <span className="font-semibold">
                            {bankDetails.bank_account_name}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-green-100 px-3 py-1.5 text-xs font-semibold text-green-800">
                    <span className="material-symbols-outlined text-sm">
                      verified
                    </span>
                    Saved
                  </span>
                </div>

                <p className="mt-4 flex items-start gap-2 border-t border-[#e6eaf0] pt-4 text-xs leading-5 text-[#737782]">
                  <span className="material-symbols-outlined text-base">
                    info
                  </span>
                  This is your saved payout destination. Withdrawal processing
                  requires the corresponding backend withdrawal endpoint.
                </p>
              </div>
            ) : (
              !showBankForm && (
                <div className="rounded-2xl border border-dashed border-[#c2c6d2] px-5 py-8 text-center">
                  <span className="material-symbols-outlined text-4xl text-[#8a909d]">
                    account_balance
                  </span>

                  <h3 className="mt-3 font-semibold text-[#30343b]">
                    No payout bank account added
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#737782]">
                    Add a Nigerian bank account so your payout details are
                    available when the backend supports withdrawals.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setBankSectionError(null);
                      setShowBankForm(true);

                      if (banks.length === 0 && !banksLoading) {
                        void loadBanks();
                      }
                    }}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#00366c] px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#edf4fc]"
                  >
                    <span className="material-symbols-outlined text-lg">
                      add
                    </span>
                    Add your bank details
                  </button>
                </div>
              )
            )}

            {showBankForm && !bankDetails?.has_bank_account && (
              <form
                onSubmit={(event) => void handleAddBankAccount(event)}
                className="space-y-5 rounded-2xl border border-[#dce2eb] p-5"
              >
                <div>
                  <h3 className="font-semibold text-[#00366c]">
                    Add a bank account
                  </h3>
                  <p className="mt-1 text-sm text-[#737782]">
                    Enter the account details exactly as registered with your
                    bank. The server will verify the account.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="payout-bank"
                    className="block text-sm font-semibold text-[#30343b]"
                  >
                    Bank
                  </label>

                  <select
                    id="payout-bank"
                    value={selectedBankCode}
                    onChange={(event) =>
                      setSelectedBankCode(event.target.value)
                    }
                    disabled={banksLoading || savingBank}
                    required
                    className="min-h-12 w-full rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm text-[#191c1e] outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:cursor-not-allowed disabled:bg-[#f2f4f8]"
                  >
                    <option value="">
                      {banksLoading
                        ? "Loading supported banks..."
                        : "Select your bank"}
                    </option>

                    {banks.map((bank) => (
                      <option key={bank.code} value={bank.code}>
                        {bank.name}
                      </option>
                    ))}
                  </select>

                  {!banksLoading && banks.length === 0 && (
                    <button
                      type="button"
                      onClick={() => void loadBanks()}
                      className="text-sm font-medium text-[#00366c] underline underline-offset-2"
                    >
                      Retry loading banks
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="payout-account-number"
                    className="block text-sm font-semibold text-[#30343b]"
                  >
                    Account Number
                  </label>

                  <input
                    id="payout-account-number"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={accountNumber}
                    onChange={(event) =>
                      setAccountNumber(
                        event.target.value.replace(/\D/g, "").slice(0, 10),
                      )
                    }
                    placeholder="Enter your 10-digit account number"
                    required
                    minLength={10}
                    maxLength={10}
                    pattern="\d{10}"
                    disabled={savingBank}
                    className="min-h-12 w-full rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm text-[#191c1e] outline-none transition placeholder:text-[#8a909d] focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10 disabled:cursor-not-allowed disabled:bg-[#f2f4f8]"
                  />

                  <p className="text-xs text-[#737782]">
                    Enter all 10 digits without spaces.
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[#e6eaf0] pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={savingBank}
                    onClick={() => {
                      setShowBankForm(false);
                      setBankSectionError(null);
                      setAccountNumber("");
                      setSelectedBankCode("");
                    }}
                    className="min-h-11 rounded-xl border border-[#c2c6d2] px-5 py-2.5 text-sm font-semibold text-[#424751] transition hover:bg-[#f7f9fc] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      savingBank ||
                      banksLoading ||
                      banks.length === 0 ||
                      !selectedBankCode ||
                      !/^\d{10}$/.test(accountNumber)
                    }
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingBank && (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    )}

                    {savingBank
                      ? "Verifying Account..."
                      : "Verify and Save Account"}
                  </button>
                </div>
              </form>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={bankDetailsLoading || banksLoading}
                onClick={() => {
                  void loadBankDetails();
                  void loadBanks();
                }}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#00366c] transition hover:bg-[#edf4fc] disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-lg">
                  refresh
                </span>
                Refresh bank details
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4">
            <p className="text-xs font-medium text-[#737782]">Transactions Loaded</p>
            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {transactions.length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4">
            <p className="text-xs font-medium text-[#737782]">Completed</p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {transactions.filter(
                (item) => item.status === "completed" || item.status === "success",
              ).length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4">
            <p className="text-xs font-medium text-[#737782]">Pending</p>
            <p className="mt-2 text-2xl font-bold text-[#735c00]">
              {transactions.filter(
                (item) => item.status === "pending" || item.status === "processing",
              ).length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4">
            <p className="text-xs font-medium text-[#737782]">Failed / Reversed</p>
            <p className="mt-2 text-2xl font-bold text-red-600">
              {transactions.filter(
                (item) => item.status === "failed" || item.status === "reversed",
              ).length}
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h3 className="text-xl font-semibold text-[#00366c]">
              Transaction History
            </h3>

            <TransactionFilters value={filter} onChange={setFilter} />
          </div>

          <TransactionList
            transactions={transactions}
            filter={filter}
            onViewAll={() => navigate("/transactions")}
          />
        </section>
      </div>

      {walletAction && wallet && (
        <WalletActionModal
          action={walletAction}
          wallet={wallet}
          hasBankAccount={Boolean(bankDetails?.has_bank_account)}
          onClose={() => setWalletAction(null)}
          onSuccess={handleWalletActionSuccess}
        />
      )}
    </main>
  );
}
