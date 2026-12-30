import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileCheck2,
  FileText,
  HelpCircle,
  LockKeyhole,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type PaymentMethod = "wallet" | "escrow";
type DocumentType = "agreement" | "terms" | "privacy" | "deed" | "help";

interface CheckoutProperty {
  id?: string;
  property_title?: string;
  title?: string;
  name?: string;
  property_description?: string;
  property_type?: string;
  property_category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  price?: number | string;
  currency?: string;
  images?: Array<{
    image_url?: string;
    url?: string;
    src?: string;
    is_primary?: boolean;
  }>;
  image_url?: string;
  image?: string;
  [key: string]: unknown;
}

interface CheckoutNavigationState {
  propertyId?: string;
  property?: CheckoutProperty;
  propertyTitle?: string;
  currency?: string;
  paymentType?: string;
  amount?: number | string;
}

interface WalletBalance {
  currency: string;
  balance: number | string;
  escrow_held?: number | string;
}

interface WalletData {
  default_currency?: string;
  balances?: WalletBalance[];
  supported_currencies?: string[];
  can_withdraw?: boolean;
}

interface WalletResponse {
  success?: boolean;
  message?: string;
  data?: WalletData;
}

const UNIT_PRICE = 100;
const PLATFORM_FEE_RATE = 0.005;
const LEGAL_FEE = 120;

const documents: Record<DocumentType, { title: string; content: string[] }> = {
  agreement: {
    title: "Investment Agreement",
    content: [
      "This preview describes the proposed fractional property investment. It is not a signed legal agreement.",
      "The estimated investment amount depends on the number of units selected, the displayed unit price, the platform fee, and the legal documentation fee.",
      "Before investing, review the property's ownership structure, fees, investment risks, transfer restrictions, and applicable legal documents.",
      "This demonstration checkout does not collect payment or establish property ownership.",
    ],
  },
  terms: {
    title: "Property Terms and Conditions",
    content: [
      "The property and investment information displayed here is for checkout review.",
      "Actual property availability, ownership rights, transfer conditions, and investment terms must be confirmed using official property documents.",
      "Property investments may involve financial risk, changes in property value, and restrictions on the transfer or sale of ownership interests.",
      "Continuing through this demonstration does not create a binding investment agreement.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    content: [
      "This standalone checkout page does not submit your information to a backend service.",
      "Your selected payment method and unit quantity are maintained in local page state while the page is open.",
      "This page does not request or transmit payment credentials, bank information, or identity documents.",
    ],
  },
  deed: {
    title: "Fractional Investment Deed Preview",
    content: [
      "This is a preview only, not an official ownership deed.",
      "Property: The property displayed in your checkout.",
      "Proposed unit allocation: The number of units selected during checkout.",
      "Investment status: Not purchased.",
      "Ownership status: No ownership interest has been issued.",
      "An official deed must be prepared, verified, and executed through the applicable legal process before ownership can be established.",
    ],
  },
  help: {
    title: "Investment Checkout Help",
    content: [
      "Choose the number of fractional units you wish to review.",
      "Digital Wallet and Direct Escrow both continue to the payment page with your selected method.",
      "If your account is not registered as an investor, you can register as an investor for a more relevant investment experience.",
      "No payment is processed by this checkout preview.",
    ],
  },
};

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency || "USD"} ${value.toFixed(2)}`;
  }
}

function readUserRole(): string {
  const roleKeys = ["domyheritage_selected_role", "domyheritage_role", "role"];

  for (const key of roleKeys) {
    const value = localStorage.getItem(key);

    if (value) {
      const normalized = value.trim().replace(/^["']|["']$/g, "").toLowerCase();

      if (normalized && normalized !== "null" && normalized !== "undefined") {
        return normalized;
      }
    }
  }

  const rawUser = localStorage.getItem("user");

  if (rawUser) {
    try {
      const user = JSON.parse(rawUser) as {
        role?: string;
        selected_role?: string;
        user?: { role?: string; selected_role?: string };
      };

      return String(
        user.role ??
          user.selected_role ??
          user.user?.role ??
          user.user?.selected_role ??
          "",
      )
        .trim()
        .toLowerCase();
    } catch {
      return "";
    }
  }

  return "";
}

function normalizeWalletResponse(response: WalletResponse | WalletData): WalletData {
  if (!response || typeof response !== "object") {
    return {};
  }

  if ("data" in response && response.data && typeof response.data === "object") {
    return response.data;
  }

  return response as WalletData;
}

function getNumericBalance(value: number | string | undefined): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

export default function InvestmentCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const navigationState = (location.state ?? {}) as CheckoutNavigationState;
  const property = navigationState.property;

  const propertyId =
    navigationState.propertyId ??
    searchParams.get("propertyId") ??
    searchParams.get("property_id") ??
    property?.id ??
    "";

  const propertyTitle =
    navigationState.propertyTitle ??
    property?.property_title ??
    property?.title ??
    property?.name ??
    searchParams.get("title") ??
    "Mayfair Heritage Estate";

  const currency = (
    navigationState.currency ??
    property?.currency ??
    searchParams.get("currency") ??
    "USD"
  ).toUpperCase();

  const initialAmount = Number(
    navigationState.amount ?? searchParams.get("amount"),
  );

  const [units, setUnits] = useState(() =>
    Number.isFinite(initialAmount) && initialAmount >= UNIT_PRICE
      ? Math.max(1, Math.floor(initialAmount / UNIT_PRICE))
      : 150,
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("wallet");
  const [activeDocument, setActiveDocument] = useState<DocumentType | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState("");

  const role = useMemo(() => readUserRole(), []);

  const isLoggedIn = Boolean(
    localStorage.getItem("access_token") ||
      localStorage.getItem("refresh_token") ||
      localStorage.getItem("user"),
  );

  const isInvestor = role === "investor";

  const propertyAmount = units * UNIT_PRICE;
  const platformFee = propertyAmount * PLATFORM_FEE_RATE;
  const total = propertyAmount + platformFee + LEGAL_FEE;

  const loadWallet = useCallback(async () => {
    if (!isLoggedIn) {
      setWallet(null);
      setWalletLoading(false);
      setWalletError("Please sign in to view your wallet balance.");
      return;
    }

    setWalletLoading(true);
    setWalletError("");

    try {
      const response = await api<WalletResponse>(
        `/wallet?_=${Date.now()}`,
        {
          method: "GET",
        },
      );

      const walletData = normalizeWalletResponse(response);

      setWallet({
        ...walletData,
        balances: Array.isArray(walletData.balances)
          ? walletData.balances
          : [],
      });
    } catch (error) {
      console.error("Investment checkout wallet request failed:", error);

      setWallet(null);

      setWalletError(
        error instanceof Error
          ? error.message
          : "Unable to retrieve your wallet balance. Please try again.",
      );
    } finally {
      setWalletLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const walletBalances = Array.isArray(wallet?.balances)
    ? wallet.balances
    : [];

  const defaultWalletCurrency = (
    wallet?.default_currency ||
    walletBalances[0]?.currency ||
    "NGN"
  ).toUpperCase();

  const selectedCurrencyBalance = walletBalances.find(
    (item) => item.currency?.toUpperCase() === currency,
  );

  const selectedCurrencyWalletBalance = getNumericBalance(
    selectedCurrencyBalance?.balance,
  );

  const totalWalletBalance = walletBalances.reduce(
    (sum, item) => sum + getNumericBalance(item.balance),
    0,
  );

  const hasAnyWalletFunds = walletBalances.some(
    (item) => getNumericBalance(item.balance) > 0,
  );

  const hasSelectedCurrencyBalance = Boolean(selectedCurrencyBalance);

  const hasEnoughWalletFunds =
    hasSelectedCurrencyBalance && selectedCurrencyWalletBalance >= total;

  const walletInsufficient =
    !walletLoading &&
    !walletError &&
    paymentMethod === "wallet" &&
    !hasEnoughWalletFunds;

  const image =
    property?.images?.find((item) => item.is_primary)?.image_url ??
    property?.images?.find((item) => item.is_primary)?.url ??
    property?.images?.[0]?.image_url ??
    property?.images?.[0]?.url ??
    property?.images?.[0]?.src ??
    property?.image_url ??
    property?.image ??
    "";

  const locationLabel = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const continueToPayment = () => {
    if (!acceptedTerms) return;

    if (paymentMethod === "wallet" && !hasEnoughWalletFunds) {
      return;
    }

    const params = new URLSearchParams(searchParams);

    if (propertyId) {
      params.set("propertyId", propertyId);
    }

    params.set("type", "investment");
    params.set("paymentType", "investment");
    params.set("paymentMethod", paymentMethod);
    params.set("method", paymentMethod);
    params.set("currency", currency);
    params.set("title", propertyTitle);
    params.set("units", String(units));
    params.set("amount", total.toFixed(2));

    navigate(`/payment?${params.toString()}`, {
      state: {
        ...navigationState,
        propertyId,
        property,
        propertyTitle,
        currency,
        paymentType: "investment",
        paymentMethod,
        units,
        propertyAmount,
        platformFee,
        legalFee: LEGAL_FEE,
        amount: total,
        total,
      },
    });
  };

  const registerAsInvestor = () => {
    const params = new URLSearchParams();

    params.set("role", "investor");
    params.set("redirect", "/investment-checkout");

    if (propertyId) {
      params.set("propertyId", propertyId);
    }

    params.set("type", "investment");
    params.set("currency", currency);
    params.set("title", propertyTitle);

    navigate(`/register?${params.toString()}`);
  };

  const closeDocument = () => setActiveDocument(null);

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
          >
            <ArrowLeft size={18} />
            Back
          </button>

          <div className="flex items-center gap-2 text-sm font-bold text-[#00366c] sm:text-base">
            <ShieldCheck size={22} className="text-[#0b4d91]" />
            Heritage Investment
          </div>

          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 sm:text-sm">
            <LockKeyhole size={15} />
            Secure checkout
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-[#0b4d91]">
            Investment checkout
          </p>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl">
            Finalize Investment
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Review your proposed fractional investment, select a payment
            method, and continue to the payment page.
          </p>
        </div>

        {isLoggedIn && !isInvestor && (
          <section className="mb-7 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-amber-950">
                Register as an investor for a better experience
              </p>

              <p className="mt-1 text-sm leading-6 text-amber-900">
                Your current account role is {role || "not specified"}. You can
                continue reviewing this investment, or register as an investor
                to access an investment-focused experience.
              </p>
            </div>

            <button
              type="button"
              onClick={registerAsInvestor}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Register as Investor <ArrowRight size={16} />
            </button>
          </section>
        )}

        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="font-bold text-[#00366c]">
                  Investment property
                </h2>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  Investment Grade
                </span>
              </div>

              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:p-6">
                {image ? (
                  <img
                    src={image}
                    alt={propertyTitle}
                    className="h-44 w-full rounded-xl object-cover sm:w-52"
                  />
                ) : (
                  <div className="flex h-44 w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#00366c] to-[#0b4d91] text-center text-white sm:w-52">
                    <div>
                      <ShieldCheck className="mx-auto mb-2" size={32} />
                      <span className="text-sm font-bold">
                        Heritage Property
                      </span>
                    </div>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-extrabold text-[#00366c]">
                    {propertyTitle}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {locationLabel || "Property details available for review"}
                  </p>

                  {property?.property_type && (
                    <p className="mt-2 text-sm text-slate-600">
                      Type: {property.property_type}
                    </p>
                  )}

                  {property?.property_description && (
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
                      {property.property_description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0b4d91]">
                      Fractional ownership
                    </span>

                    <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      {units} proposed units
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h2 className="text-lg font-bold text-[#00366c]">
                  Configure your investment
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Each displayed unit is priced at{" "}
                  {formatMoney(UNIT_PRICE, currency)}.
                </p>
              </div>

              <label
                htmlFor="investment-units"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Number of units
              </label>

              <div className="flex max-w-sm items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease investment units"
                  onClick={() =>
                    setUnits((current) => Math.max(1, current - 1))
                  }
                  disabled={units <= 1}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-lg font-bold text-[#00366c] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>

                <input
                  id="investment-units"
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  value={units}
                  onChange={(event) => {
                    const next = Number(event.target.value);

                    if (
                      Number.isInteger(next) &&
                      next >= 1 &&
                      next <= 1000000
                    ) {
                      setUnits(next);
                    }
                  }}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-center font-bold text-[#00366c] outline-none focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                />

                <button
                  type="button"
                  aria-label="Increase investment units"
                  onClick={() =>
                    setUnits((current) => Math.min(1000000, current + 1))
                  }
                  disabled={units >= 1000000}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-lg font-bold text-[#00366c] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveDocument("agreement")}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-[#0b4d91] hover:bg-blue-50"
                >
                  <FileCheck2
                    className="shrink-0 text-[#0b4d91]"
                    size={22}
                  />

                  <span>
                    <span className="block text-sm font-bold text-[#00366c]">
                      Investment Agreement
                    </span>

                    <span className="mt-1 block text-xs text-slate-500">
                      Review agreement preview
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDocument("deed")}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-[#0b4d91] hover:bg-blue-50"
                >
                  <FileText className="shrink-0 text-[#0b4d91]" size={22} />

                  <span>
                    <span className="block text-sm font-bold text-[#00366c]">
                      Fractional Deed
                    </span>

                    <span className="mt-1 block text-xs text-slate-500">
                      View deed preview
                    </span>
                  </span>
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="mb-1 text-lg font-bold text-[#00366c]">
                Select payment method
              </h2>

              <p className="mb-5 text-sm leading-6 text-slate-500">
                Your wallet balance is retrieved from your DomyHeritage
                account. Direct Escrow continues to the payment page.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("wallet")}
                  aria-pressed={paymentMethod === "wallet"}
                  className={`rounded-xl border p-4 text-left transition ${
                    paymentMethod === "wallet"
                      ? "border-[#0b4d91] bg-blue-50 ring-2 ring-blue-100"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Wallet size={23} className="text-[#0b4d91]" />

                    {paymentMethod === "wallet" && (
                      <CheckCircle2
                        size={20}
                        className="text-[#0b4d91]"
                      />
                    )}
                  </div>

                  <p className="mt-3 font-bold text-[#00366c]">
                    Digital Wallet
                  </p>

                  {walletLoading ? (
                    <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 size={14} className="animate-spin" />
                      Retrieving wallet balance...
                    </p>
                  ) : walletError ? (
                    <p className="mt-2 text-xs text-red-600">
                      Wallet balance unavailable.
                    </p>
                  ) : (
                    <>
                      <p className="mt-2 text-xs font-semibold text-slate-600">
                        Available {currency} balance
                      </p>

                      <p className="mt-1 text-lg font-extrabold text-[#00366c]">
                        {formatMoney(selectedCurrencyWalletBalance, currency)}
                      </p>

                      {!hasAnyWalletFunds && (
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          There is currently no funds in your wallet.
                        </p>
                      )}

                      {hasAnyWalletFunds && !hasSelectedCurrencyBalance && (
                        <p className="mt-2 text-xs text-amber-700">
                          Your wallet has funds in another currency, but no{" "}
                          {currency} balance.
                        </p>
                      )}

                      {hasSelectedCurrencyBalance &&
                        selectedCurrencyWalletBalance === 0 &&
                        hasAnyWalletFunds && (
                          <p className="mt-2 text-xs text-amber-700">
                            Your {currency} wallet balance is currently zero.
                          </p>
                        )}
                    </>
                  )}

                  <p className="mt-3 text-xs font-medium text-slate-600">
                    {walletLoading
                      ? "Checking available funds"
                      : "Pay using your wallet balance"}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("escrow")}
                  aria-pressed={paymentMethod === "escrow"}
                  className={`rounded-xl border p-4 text-left transition ${
                    paymentMethod === "escrow"
                      ? "border-[#0b4d91] bg-blue-50 ring-2 ring-blue-100"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <ShieldCheck size={23} className="text-[#0b4d91]" />

                    {paymentMethod === "escrow" && (
                      <CheckCircle2
                        size={20}
                        className="text-[#0b4d91]"
                      />
                    )}
                  </div>

                  <p className="mt-3 font-bold text-[#00366c]">
                    Direct Escrow
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Bank transfer / wire
                  </p>

                  <p className="mt-2 text-xs font-medium text-slate-600">
                    Continue to payment
                  </p>
                </button>
              </div>

              {wallet && !walletLoading && !walletError && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#00366c]">
                        Your wallet balances
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Default currency: {defaultWalletCurrency}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void loadWallet()}
                      disabled={walletLoading}
                      aria-label="Refresh wallet balance"
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[#0b4d91] transition hover:bg-blue-100 disabled:opacity-50"
                    >
                      <RefreshCw size={14} />
                      Refresh
                    </button>
                  </div>

                  {walletBalances.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {walletBalances.map((item, index) => {
                        const balanceCurrency =
                          item.currency?.toUpperCase() || "NGN";

                        const balance = getNumericBalance(item.balance);

                        const held = getNumericBalance(item.escrow_held);

                        return (
                          <div
                            key={`${balanceCurrency}-${index}`}
                            className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-700">
                                {balanceCurrency}
                              </p>

                              {held > 0 && (
                                <p className="text-xs text-slate-500">
                                  Escrow held:{" "}
                                  {formatMoney(held, balanceCurrency)}
                                </p>
                              )}
                            </div>

                            <p className="text-sm font-bold text-[#00366c]">
                              {formatMoney(balance, balanceCurrency)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-amber-700">
                      There is currently no funds in your wallet.
                    </p>
                  )}

                  {hasAnyWalletFunds && (
                    <p className="mt-3 text-xs text-slate-500">
                      Total of displayed wallet balances:{" "}
                      {formatMoney(totalWalletBalance, defaultWalletCurrency)}
                    </p>
                  )}
                </div>
              )}

              {walletError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-semibold text-red-700">
                    {walletError}
                  </p>

                  <button
                    type="button"
                    onClick={() => void loadWallet()}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
                  >
                    <RefreshCw size={14} />
                    Retry wallet request
                  </button>
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-xl font-extrabold text-[#00366c]">
                Investment summary
              </h2>

              <div className="mt-5 space-y-4">
                <div className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-slate-600">
                    {units} units × {formatMoney(UNIT_PRICE, currency)}
                  </span>

                  <span className="text-right font-semibold text-slate-800">
                    {formatMoney(propertyAmount, currency)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-slate-600">
                    Platform fee (0.5%)
                  </span>

                  <span className="text-right font-semibold text-slate-800">
                    {formatMoney(platformFee, currency)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-slate-600">
                    Legal &amp; escrow documentation
                  </span>

                  <span className="text-right font-semibold text-slate-800">
                    {formatMoney(LEGAL_FEE, currency)}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-200 pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-bold text-[#00366c]">
                      Estimated total
                    </span>

                    <span className="text-2xl font-extrabold text-[#00366c]">
                      {formatMoney(total, currency)}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Final fees and payable amounts must be confirmed on the
                    payment page.
                  </p>
                </div>
              </div>

              {paymentMethod === "wallet" &&
                !walletLoading &&
                !walletError && (
                  <div
                    className={`mt-5 rounded-xl p-3 ${
                      hasEnoughWalletFunds
                        ? "bg-emerald-50"
                        : "bg-amber-50"
                    }`}
                  >
                    {hasEnoughWalletFunds ? (
                      <>
                        <p className="text-sm font-bold text-emerald-800">
                          Sufficient wallet balance
                        </p>

                        <p className="mt-1 text-xs text-emerald-700">
                          Your available {currency} balance covers this
                          investment.
                        </p>

                        <div className="mt-2 flex justify-between gap-3 text-xs text-emerald-800">
                          <span>Balance after payment</span>

                          <strong>
                            {formatMoney(
                              selectedCurrencyWalletBalance - total,
                              currency,
                            )}
                          </strong>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-amber-800">
                          Insufficient wallet balance
                        </p>

                        <p className="mt-1 text-xs leading-5 text-amber-700">
                          Your available {currency} balance is{" "}
                          {formatMoney(
                            selectedCurrencyWalletBalance,
                            currency,
                          )}
                          . You need{" "}
                          {formatMoney(
                            Math.max(
                              0,
                              total - selectedCurrencyWalletBalance,
                            ),
                            currency,
                          )}{" "}
                          more to pay for this investment using your wallet.
                        </p>
                      </>
                    )}
                  </div>
                )}

              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) =>
                    setAcceptedTerms(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 accent-[#00366c]"
                />

                <span className="text-xs leading-5 text-slate-600">
                  I have reviewed the investment information and understand
                  this is a checkout preview. I agree to review the applicable
                  terms before proceeding.
                </span>
              </label>

              <button
                type="button"
                onClick={continueToPayment}
                disabled={
                  !acceptedTerms ||
                  (paymentMethod === "wallet" &&
                    (walletLoading || Boolean(walletError) || !hasEnoughWalletFunds))
                }
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue to Payment <ArrowRight size={18} />
              </button>

              {paymentMethod === "wallet" && walletInsufficient && (
                <p className="mt-3 text-center text-xs leading-5 text-amber-700">
                  Fund your wallet or select Direct Escrow to continue.
                </p>
              )}

              <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                <LockKeyhole size={14} />
                Processed through the payment page
              </p>
            </section>

            <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
              <h3 className="flex items-center gap-2 font-bold text-[#00366c]">
                <ShieldCheck size={20} />
                What happens next?
              </h3>

              <ul className="mt-4 space-y-3">
                {[
                  "Continue to the payment page.",
                  "Complete any required identity verification.",
                  "Review the official investment documents.",
                  "Ownership is not issued until the applicable process is completed.",
                ].map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2 text-sm leading-5 text-slate-600"
                  >
                    <Check
                      size={16}
                      className="mt-0.5 shrink-0 text-[#0b4d91]"
                    />
                    {step}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => setActiveDocument("help")}
                className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#0b4d91] hover:underline"
              >
                <HelpCircle size={17} />
                Checkout help
              </button>
            </section>

            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setActiveDocument("privacy")}
                className="hover:text-[#00366c] hover:underline"
              >
                Privacy policy
              </button>

              <button
                type="button"
                onClick={() => setActiveDocument("terms")}
                className="hover:text-[#00366c] hover:underline"
              >
                Terms &amp; conditions
              </button>

              <button
                type="button"
                onClick={() => setActiveDocument("help")}
                className="hover:text-[#00366c] hover:underline"
              >
                Help center
              </button>
            </div>
          </aside>
        </div>
      </div>

      {activeDocument && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDocument();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-document-title"
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                  Information preview
                </p>

                <h2
                  id="investment-document-title"
                  className="mt-2 text-xl font-extrabold text-[#00366c]"
                >
                  {documents[activeDocument].title}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeDocument}
                aria-label="Close document"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {documents[activeDocument].content.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-sm leading-6 text-slate-600"
                >
                  {paragraph
                    .replace(
                      "The property displayed in your checkout.",
                      propertyTitle,
                    )
                    .replace(
                      "The number of units selected during checkout.",
                      String(units),
                    )}
                </p>
              ))}
            </div>

            <button
              type="button"
              onClick={closeDocument}
              className="mt-7 w-full rounded-xl bg-[#00366c] px-5 py-3 font-bold text-white hover:bg-[#0b4d91]"
            >
              Close
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
