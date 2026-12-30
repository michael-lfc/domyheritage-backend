import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowBack,
  ArrowForward,
  AccountBalance,
  AccountBalanceWallet,
  CheckCircle,
  Description,
  Lock,
  LocationOn,
  VerifiedUser,
  Close,
} from "@mui/icons-material";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import api from "../../services/api";

type PaymentMethod = "wallet" | "escrow";

interface InvestmentProperty {
  id: string;
  property_title: string;
  total_shares: number;
  price_per_share: string;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
}

interface InvestmentPropertyResponse {
  success: boolean;
  data: InvestmentProperty;
  message?: string;
}

interface Wallet {
  id: string;
  user_id: string;
  balance: string;
  currency: string;
  is_active: boolean;
  created_at: string;
}

interface WalletResponse {
  success: boolean;
  data: Wallet;
  message?: string;
}

interface InvestmentResponse {
  success: boolean;
  data: {
    message: string;
    investment: {
      id: string;
      shares_purchased: number;
      price_per_share: string;
      total_amount: number;
      shares_remaining: number;
      status: string;
      property: {
        property_title: string;
        city: string;
      };
    };
  };
  message?: string;
}

interface PaymentResponse {
  success?: boolean;
  message: string;
  authorization_url: string;
  access_code: string;
  reference: string;
}

interface ApiError extends Error {
  status?: number;
  data?: unknown;
  response?: {
    data?: unknown;
    status?: number;
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  const apiError = error as ApiError;

  const candidates: unknown[] = [
    apiError?.data,
    apiError?.response?.data,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate;
    }

    if (candidate && typeof candidate === "object") {
      const body = candidate as {
        message?: unknown;
        error?: unknown;
      };

      if (typeof body.message === "string" && body.message.trim()) {
        return body.message;
      }

      if (typeof body.error === "string" && body.error.trim()) {
        return body.error;
      }
    }
  }

  return apiError?.message?.trim() || fallback;
}

function formatMoney(amount: number, currency = "NGN"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: /^[A-Z]{3}$/.test(currency) ? currency : "NGN",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${currency} ${safeAmount.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

const InvestmentOpportunitiesCheckout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { propertyId: routePropertyId } = useParams<{
    propertyId: string;
  }>();

  const propertyId =
    routePropertyId ||
    new URLSearchParams(location.search).get("propertyId") ||
    new URLSearchParams(location.search).get("id") ||
    (location.state as { propertyId?: string } | null)?.propertyId ||
    "";

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("wallet");

  const [property, setProperty] = useState<InvestmentProperty | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);

  const [shares, setShares] = useState<number>(() => {
    const stateShares = (
      location.state as { shares?: number } | null
    )?.shares;

    const queryShares = Number(
      new URLSearchParams(location.search).get("shares"),
    );

    if (
      stateShares !== undefined &&
      Number.isFinite(stateShares) &&
      stateShares > 0
    ) {
      return Math.floor(stateShares);
    }

    if (Number.isFinite(queryShares) && queryShares > 0) {
      return Math.floor(queryShares);
    }

    return 1;
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isWalletLoading, setIsWalletLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [investmentResult, setInvestmentResult] =
    useState<InvestmentResponse["data"]["investment"] | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [walletError, setWalletError] = useState("");

  const pricePerShare = useMemo(() => {
    const value = Number(property?.price_per_share);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }, [property]);

  const investmentAmount = useMemo(
    () => shares * pricePerShare,
    [shares, pricePerShare],
  );

  const walletBalance = useMemo(() => {
    const value = Number(wallet?.balance);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }, [wallet]);

  const walletCurrency = wallet?.currency || "NGN";
  const walletHasEnoughFunds =
    Boolean(wallet) &&
    walletBalance >= investmentAmount &&
    investmentAmount > 0;

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/invest");
    }
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;

    const loadProperty = async () => {
      if (!propertyId) {
        setErrorMessage(
          "A property ID is required to continue with this investment.",
        );
        setProperty(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      setProperty(null);

      try {
        const response = await api<InvestmentPropertyResponse>(
          `/investment/property/${encodeURIComponent(propertyId)}`,
        );

        if (cancelled) {
          return;
        }

        if (!response?.data) {
          throw new Error(
            response?.message ||
              "The server did not return investment details for this property.",
          );
        }

        setProperty(response.data);

        setShares((currentShares) => {
          const available = Math.max(
            0,
            Math.floor(Number(response.data.available_shares) || 0),
          );

          if (available === 0) {
            return 1;
          }

          return Math.min(
            available,
            Math.max(1, Math.floor(currentShares)),
          );
        });
      } catch (error) {
        if (cancelled) {
          return;
        }

        setProperty(null);
        setErrorMessage(
          getErrorMessage(
            error,
            "Unable to load the investment details. Please try again.",
          ),
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    const loadWallet = async () => {
      setIsWalletLoading(true);
      setWalletError("");

      try {
        const response = await api<WalletResponse>("/user/my-wallet");

        if (cancelled) {
          return;
        }

        if (!response?.data) {
          throw new Error(
            response?.message || "The server did not return wallet details.",
          );
        }

        setWallet(response.data);
      } catch (error) {
        if (cancelled) {
          return;
        }

        setWallet(null);
        setWalletError(
          getErrorMessage(
            error,
            "Unable to retrieve your wallet balance.",
          ),
        );
      } finally {
        if (!cancelled) {
          setIsWalletLoading(false);
        }
      }
    };

    void loadProperty();
    void loadWallet();

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const handleConfirm = async () => {
    if (isProcessing || !propertyId || !property) {
      return;
    }

    if (!Number.isFinite(shares) || shares < 1) {
      setErrorMessage("Please select at least one share.");
      return;
    }

    if (shares > property.available_shares) {
      setErrorMessage(
        `Only ${property.available_shares} shares are currently available.`,
      );
      return;
    }

    if (pricePerShare <= 0 || investmentAmount <= 0) {
      setErrorMessage(
        "The investment price is invalid. Please refresh and try again.",
      );
      return;
    }

    setErrorMessage("");
    setIsProcessing(true);

    try {
      if (paymentMethod === "wallet") {
        if (!wallet) {
          throw new Error(
            walletError ||
              "Unable to retrieve your wallet balance. Please try again or choose Paystack.",
          );
        }

        if (wallet.is_active === false) {
          throw new Error(
            "Your wallet is inactive. Please contact support or choose Paystack.",
          );
        }

        if (walletBalance < investmentAmount) {
          throw new Error(
            `Insufficient wallet balance. Your available balance is ${formatMoney(
              walletBalance,
              walletCurrency,
            )}.`,
          );
        }

        const response = await api<InvestmentResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              shares,
            }),
          },
        );

        if (!response?.data?.investment) {
          throw new Error(
            response?.message ||
              "The server did not return the completed investment details.",
          );
        }

        setInvestmentResult(response.data.investment);
        setShowSuccess(true);
        return;
      }

      const payment = await api<PaymentResponse>(
        "/payment/initialize-payment",
        {
          method: "POST",
          body: JSON.stringify({
            amount: investmentAmount,
            type: "investment",
            property_id: propertyId,
            currency: walletCurrency || "NGN",
            callback_url: `${window.location.origin}/payment/callback`,
          }),
        },
      );

      if (
        !payment?.authorization_url ||
        typeof payment.authorization_url !== "string"
      ) {
        throw new Error(
          payment?.message ||
            "The payment gateway did not return a checkout URL.",
        );
      }

      window.location.assign(payment.authorization_url);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          "Unable to process the investment. Please try again.",
        ),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc]">
        <div className="flex items-center gap-3 text-[#00366c]">
          <LoaderCircle className="animate-spin" />
          <span className="font-semibold">
            Loading investment details...
          </span>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="w-full max-w-lg rounded-2xl border border-[#c2c6d2] bg-white p-8 text-center">
          <h1 className="mb-3 text-2xl font-bold text-[#00366c]">
            Investments unavailable
          </h1>

          <p className="mb-6 text-sm leading-6 text-[#424751]">
            {errorMessage ||
              "We could not load this property's investment details."}
          </p>

          <button
            type="button"
            onClick={handleBack}
            className="rounded-xl bg-[#00366c] px-6 py-3 font-bold text-white"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const noSharesAvailable = property.available_shares < 1;

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 py-2 backdrop-blur-md md:px-12">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="rounded-full p-2 text-[#424751] transition-colors hover:bg-[#eceef1]"
          >
            <ArrowBack fontSize="small" />
          </button>

          <span className="text-xl font-bold tracking-tight text-[#00366c]">
            DomyHeritage
          </span>
        </div>

        <div className="flex items-center gap-3 text-sm font-semibold tracking-wide text-[#424751]">
          <span className="hidden md:block">SECURE CHECKOUT</span>
          <Lock fontSize="small" />
        </div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1280px] px-5 py-10 md:px-12">
        <div className="animate-[slideIn_.6s_ease-out]">
          <section className="mb-10">
            <h1 className="mb-1 text-3xl font-extrabold tracking-tight text-[#00366c] md:text-4xl">
              Finalize Investment
            </h1>

            <p className="max-w-2xl text-base leading-7 text-[#424751]">
              Review your fractional ownership details before confirming your
              transaction.
            </p>
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-6 lg:flex-row">
            <div className="min-w-0 flex-1 space-y-6">
              <section className="rounded-xl border border-[#c2c6d2] bg-white p-6">
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col justify-center">
                    <span className="mb-2 w-fit rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#715300]">
                      Fractional Investment
                    </span>

                    <h2 className="text-xl font-bold text-[#00366c]">
                      {property.property_title}
                    </h2>

                    <p className="mt-2 flex items-center gap-1 text-sm text-[#424751]">
                      <LocationOn sx={{ fontSize: 18 }} />
                      Property investment
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <p className="text-xs text-[#737782]">Total Shares</p>
                      <p className="mt-1 font-bold text-[#00366c]">
                        {property.total_shares.toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <p className="text-xs text-[#737782]">Available</p>
                      <p className="mt-1 font-bold text-[#00366c]">
                        {property.available_shares.toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <p className="text-xs text-[#737782]">Purchased</p>
                      <p className="mt-1 font-bold text-[#00366c]">
                        {property.purchased_shares.toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-4">
                      <p className="text-xs text-[#737782]">Sold</p>
                      <p className="mt-1 font-bold text-[#00366c]">
                        {property.percentage_sold}%
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#c2c6d2] bg-white">
                <div className="border-b border-[#c2c6d2] p-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#00366c]">
                    Investment Details
                  </h3>
                </div>

                <div className="space-y-5 p-6">
                  <div>
                    <label
                      htmlFor="shares"
                      className="mb-2 block text-sm font-semibold text-[#424751]"
                    >
                      Number of Shares
                    </label>

                    <input
                      id="shares"
                      type="number"
                      min={1}
                      max={property.available_shares}
                      step={1}
                      value={shares}
                      disabled={noSharesAvailable || isProcessing}
                      onChange={(event) => {
                        const value = Number(event.target.value);

                        if (!Number.isFinite(value)) {
                          setShares(1);
                          return;
                        }

                        setShares(
                          Math.min(
                            property.available_shares,
                            Math.max(1, Math.floor(value)),
                          ),
                        );
                      }}
                      className="w-full rounded-xl border border-[#c2c6d2] px-4 py-3 font-semibold outline-none focus:border-[#00366c] disabled:cursor-not-allowed disabled:bg-[#f2f4f7]"
                    />

                    <p className="mt-2 text-xs text-[#737782]">
                      {property.available_shares.toLocaleString()} shares
                      currently available.
                    </p>
                  </div>
                </div>
              </section>

              <section className="overflow-hidden rounded-xl border border-[#c2c6d2] bg-white">
                <div className="border-b border-[#c2c6d2] p-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#00366c]">
                    Purchase Summary
                  </h3>
                </div>

                <div className="space-y-4 p-6">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-[#424751]">
                      Fractional Shares ({shares} units)
                    </span>

                    <span className="text-right text-sm font-semibold text-[#191c1e]">
                      {formatMoney(investmentAmount, walletCurrency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-[#424751]">
                      Price Per Share
                    </span>

                    <span className="text-right text-sm font-semibold text-[#191c1e]">
                      {formatMoney(pricePerShare, walletCurrency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[#c2c6d2] pt-4">
                    <span className="text-lg font-bold text-[#00366c]">
                      Total Investment
                    </span>

                    <span className="text-right text-lg font-bold text-[#00366c]">
                      {formatMoney(investmentAmount, walletCurrency)}
                    </span>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#c2c6d2] bg-white">
                <div className="border-b border-[#c2c6d2] p-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#00366c]">
                    Payment Method
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("wallet")}
                    className={`rounded-xl border-2 p-4 text-left transition-all ${
                      paymentMethod === "wallet"
                        ? "border-[#00366c] bg-[#00366c]/5"
                        : "border-[#c2c6d2] hover:border-[#00366c]"
                    }`}
                  >
                    <div className="flex items-start">
                      <span
                        className={`mr-3 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          paymentMethod === "wallet"
                            ? "border-[#00366c]"
                            : "border-[#737782]"
                        }`}
                      >
                        {paymentMethod === "wallet" && (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#00366c]" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-bold text-[#00366c]">
                          <AccountBalanceWallet fontSize="small" />
                          Digital Wallet
                        </span>

                        <span className="mt-1 block break-words text-sm text-[#424751]">
                          Balance:{" "}
                          {isWalletLoading
                            ? "Loading..."
                            : wallet
                              ? formatMoney(walletBalance, walletCurrency)
                              : "Unavailable"}
                        </span>

                        {walletError && (
                          <span className="mt-2 block text-xs text-red-600">
                            {walletError}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("escrow")}
                    className={`rounded-xl border-2 p-4 text-left transition-all ${
                      paymentMethod === "escrow"
                        ? "border-[#00366c] bg-[#00366c]/5"
                        : "border-[#c2c6d2] hover:border-[#00366c]"
                    }`}
                  >
                    <div className="flex items-start">
                      <span
                        className={`mr-3 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          paymentMethod === "escrow"
                            ? "border-[#00366c]"
                            : "border-[#737782]"
                        }`}
                      >
                        {paymentMethod === "escrow" && (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#00366c]" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-bold text-[#191c1e]">
                          <AccountBalance fontSize="small" />
                          Paystack Payment
                        </span>

                        <span className="mt-1 block text-sm text-[#424751]">
                          Pay securely through Paystack.
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </section>
            </div>

            <aside className="w-full space-y-6 lg:w-[400px]">
              <div className="rounded-xl border border-[#e2e8f0] bg-white/80 p-6 shadow-[0_10px_20px_rgba(11,77,145,0.05)] backdrop-blur-xl lg:sticky lg:top-[88px]">
                <h3 className="mb-6 text-xl font-bold text-[#00366c]">
                  Confirm Investment
                </h3>

                <div className="mb-6 space-y-4">
                  <div className="flex items-start gap-4">
                    <VerifiedUser
                      className="mt-0.5 shrink-0 text-[#795900]"
                      fontSize="small"
                    />

                    <p className="text-sm leading-6 text-[#424751]">
                      Your investment will be processed using the selected
                      payment method.
                    </p>
                  </div>

                  <div className="flex items-start gap-4">
                    <Description
                      className="mt-0.5 shrink-0 text-[#795900]"
                      fontSize="small"
                    />

                    <p className="text-sm leading-6 text-[#424751]">
                      By clicking below, you confirm the investment details and
                      agree to the applicable investment terms.
                    </p>
                  </div>
                </div>

                {noSharesAvailable && (
                  <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    No shares are currently available for this investment.
                  </div>
                )}

                {paymentMethod === "wallet" &&
                  !walletHasEnoughFunds &&
                  !noSharesAvailable && (
                    <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {isWalletLoading
                        ? "Checking your wallet balance..."
                        : !wallet
                          ? "Your wallet balance is unavailable. Retry the wallet request or choose Paystack."
                          : "Your wallet balance is insufficient for this investment."}
                    </div>
                  )}

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={
                    isProcessing ||
                    isWalletLoading && paymentMethod === "wallet" ||
                    !Number.isFinite(shares) ||
                    shares < 1 ||
                    shares > property.available_shares ||
                    noSharesAvailable ||
                    (paymentMethod === "wallet" && !walletHasEnoughFunds)
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] py-4 text-lg font-bold text-white transition-all hover:bg-[#0b4d91] hover:shadow-lg active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-80"
                >
                  {isProcessing ? (
                    <>
                      <LoaderCircle className="animate-spin" />
                      <span>
                        {paymentMethod === "escrow"
                          ? "Redirecting to Paystack..."
                          : "Processing..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {paymentMethod === "escrow"
                          ? "Continue to Payment"
                          : "Confirm Investment"}
                      </span>

                      <ArrowForward fontSize="small" />
                    </>
                  )}
                </button>

                <p className="mt-4 text-center text-xs text-[#424751]">
                  Securely processed by DomyHeritage
                </p>
              </div>

              <div className="rounded-xl border border-[#c2c6d2] bg-[#eceef1] p-6">
                <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#424751]">
                  Investment Status
                </h4>

                <ol className="space-y-4">
                  <li className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-[10px] font-bold text-white">
                      1
                    </span>

                    <span className="text-sm text-[#191c1e]">
                      Payment / Investment Processing
                    </span>
                  </li>

                  <li className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0e3e6] text-[10px] font-bold text-[#424751]">
                      2
                    </span>

                    <span className="text-sm text-[#424751]">
                      KYC / Identity Verification
                    </span>
                  </li>

                  <li className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0e3e6] text-[10px] font-bold text-[#424751]">
                      3
                    </span>

                    <span className="text-sm text-[#424751]">
                      Fractional Ownership Certificate
                    </span>
                  </li>
                </ol>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#c2c6d2] bg-[#f2f4f7] py-10">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-6 px-5 md:flex-row md:px-12">
          <div className="text-xs text-[#424751]">
            © 2026 DomyHeritage Fractional Investments. All Rights Reserved.
          </div>

          <div className="flex flex-wrap justify-center gap-6 text-xs text-[#424751]">
            <button
              type="button"
              className="transition-colors hover:text-[#00366c]"
            >
              Privacy Policy
            </button>

            <button
              type="button"
              className="transition-colors hover:text-[#00366c]"
            >
              Terms of Investment
            </button>

            <button
              type="button"
              className="transition-colors hover:text-[#00366c]"
            >
              Help Center
            </button>
          </div>
        </div>
      </footer>

      {showSuccess && investmentResult && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-5">
          <div
            className="absolute inset-0 bg-[#00366c]/20 backdrop-blur-md"
            onClick={() => setShowSuccess(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-success-title"
            className="relative flex w-full max-w-lg flex-col items-center rounded-2xl border border-[#c2c6d2] bg-white p-8 text-center shadow-2xl md:p-10"
          >
            <button
              type="button"
              onClick={() => setShowSuccess(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-full p-2 text-[#737782] hover:bg-[#eceef1]"
            >
              <Close fontSize="small" />
            </button>

            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#ffc641] text-[#715300]">
              <CheckCircle sx={{ fontSize: 48 }} />
            </div>

            <h2
              id="investment-success-title"
              className="mb-4 text-2xl font-extrabold text-[#00366c] md:text-3xl"
            >
              Investment Successful
            </h2>

            <p className="mb-8 text-base leading-7 text-[#424751]">
              Your purchase of {investmentResult.shares_purchased} shares in{" "}
              {investmentResult.property.property_title} has been successfully
              recorded.
            </p>

            <div className="mb-8 w-full rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
              <div className="flex justify-between gap-4">
                <span className="text-sm text-[#424751]">
                  Shares purchased
                </span>

                <strong className="text-[#00366c]">
                  {investmentResult.shares_purchased}
                </strong>
              </div>

              <div className="mt-3 flex justify-between gap-4">
                <span className="text-sm text-[#424751]">Total amount</span>

                <strong className="text-right text-[#00366c]">
                  {formatMoney(
                    investmentResult.total_amount,
                    walletCurrency,
                  )}
                </strong>
              </div>

              <div className="mt-3 flex justify-between gap-4">
                <span className="text-sm text-[#424751]">Status</span>

                <strong className="capitalize text-[#00366c]">
                  {investmentResult.status}
                </strong>
              </div>
            </div>

            <div className="flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="w-full rounded-xl bg-[#00366c] py-4 font-bold text-white transition-opacity hover:opacity-90"
              >
                Go to Dashboard
              </button>

              <button
                type="button"
                onClick={() => setShowSuccess(false)}
                className="w-full rounded-xl py-4 font-bold text-[#00366c] transition-colors hover:bg-[#eceef1]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default InvestmentOpportunitiesCheckout;
