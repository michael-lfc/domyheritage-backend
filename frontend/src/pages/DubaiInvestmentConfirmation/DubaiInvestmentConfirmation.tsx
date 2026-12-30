import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  Bell,
  Check,
  Gavel,
  Lock,
  MapPin,
  Shield,
  TrendingUp,
  Verified,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type DeclarationKey = "funds" | "funding" | "dld";

interface PropertyImage {
  id?: string;
  url?: string;
  is_primary?: boolean;
}

interface PropertyData {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  images?: PropertyImage[];
  amenities?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
}

interface InvestmentPropertyData {
  id: string;
  property_title?: string;
  total_shares: number;
  price_per_share: string | number;
  purchased_shares: number;
  available_shares: number;
  total_investors: number;
  percentage_sold: number;
}

interface UserData {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  kyc_status?: string;
  is_verified?: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

interface InvestmentResponse {
  success?: boolean;
  data?: {
    message?: string;
    investment?: {
      id?: string;
      shares_purchased?: number;
      price_per_share?: string | number;
      total_amount?: number | string;
      shares_remaining?: number;
      status?: string;
      property?: {
        property_title?: string;
        city?: string;
      };
    };
  };
}

interface PaymentInitializationResponse {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
}

interface PaymentVerificationResponse {
  message?: string;
  status?: string;
  reference?: string;
  amount?: string | number;
}

const FALLBACK_PROPERTY_IMAGE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDOFqbmKLqvM_WxTbhoorKW2EFEkF7mni5KTacRbje6PQ72IgtPUL5R-cgs_jAcIakC-UVsarJfFTqnxJg6EXkkxGLYVnKLKOit4hfqDIrB7XLC_SgKTPGjn6YYnUbanbYAxW0tLR15aeczsL5ywCo-BrHp-A_hShcmM14cfcRRbDYqhnAkV7vUufSUIcXEGvtM9YeMrHBH_jXAPdE7-ayAZr-w8jcIQZJEFMednSGJ-NMv-8VouXT";

const declarations: Array<{
  key: DeclarationKey;
  title: string;
  description: string;
}> = [
  {
    key: "funds",
    title: "Source of Funds Declaration",
    description:
      "I hereby declare that the funds used for this investment are from legitimate sources and comply with applicable regulations.",
  },
  {
    key: "funding",
    title: "72-Hour Funding Commitment",
    description:
      "I understand that a 72-hour window is granted for payment completion. Failure to provide proof of transfer may result in unit release.",
  },
  {
    key: "dld",
    title: "Property Registration Terms",
    description:
      "I agree to the applicable property registration, trustee and title documentation terms associated with this investment.",
  },
];

const getApiData = <T,>(response: unknown): T | null => {
  if (
    typeof response === "object" &&
    response !== null &&
    "data" in response
  ) {
    return (response as { data: T }).data;
  }

  return response as T;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
};

const formatMoney = (
  amount: number | string | undefined,
  currency = "NGN",
) => {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0.00`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString()}`;
  }
};

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export default function DubaiInvestmentConfirmation() {
  const navigate = useNavigate();
  const { id, propertyId } = useParams<{
    id?: string;
    propertyId?: string;
  }>();
  const [searchParams] = useSearchParams();

  const selectedPropertyId =
    propertyId ||
    id ||
    searchParams.get("propertyId") ||
    searchParams.get("property_id");

  const paymentReference =
    searchParams.get("reference") ||
    searchParams.get("trxref") ||
    searchParams.get("payment_reference");

  const [property, setProperty] = useState<PropertyData | null>(null);
  const [investmentProperty, setInvestmentProperty] =
    useState<InvestmentPropertyData | null>(null);
  const [user, setUser] = useState<UserData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [accepted, setAccepted] = useState<
    Record<DeclarationKey, boolean>
  >({
    funds: false,
    funding: false,
    dld: false,
  });

  const [shares, setShares] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [paymentReferenceValue, setPaymentReferenceValue] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);

  const allAccepted = Object.values(accepted).every(Boolean);

  const currency = investmentProperty
    ? property?.currency || "NGN"
    : property?.currency || "NGN";

  const pricePerShare = Number(
    investmentProperty?.price_per_share ?? 0,
  );

  const selectedAmount = useMemo(
    () => pricePerShare * shares,
    [pricePerShare, shares],
  );

  const availableShares = investmentProperty?.available_shares ?? 0;

  const propertyImage =
    property?.images?.find((image) => image.is_primary)?.url ||
    property?.images?.[0]?.url ||
    FALLBACK_PROPERTY_IMAGE;

  const propertyLocation = [
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const loadNotifications = useCallback(async () => {
    try {
      const response = await api<Notification[]>(
        "/notification/my-notifications",
      );

      const data = getApiData<Notification[]>(response);

      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      setNotifications([]);
    }
  }, []);

  const loadPage = useCallback(async () => {
    if (!selectedPropertyId) {
      setError(
        "No property was selected. Please return to the property and try again.",
      );
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const [propertyResponse, investmentResponse, userResponse] =
        await Promise.all([
          api<{ success?: boolean; data?: PropertyData }>(
            `/property/${encodeURIComponent(selectedPropertyId)}`,
          ),
          api<{
            success?: boolean;
            data?: InvestmentPropertyData;
          }>(
            `/investment/property/${encodeURIComponent(
              selectedPropertyId,
            )}`,
          ),
          api<{ success?: boolean; data?: UserData }>(
            "/user/fetch-user",
          ),
        ]);

      const propertyData =
        getApiData<PropertyData>(propertyResponse);

      const investmentData =
        getApiData<InvestmentPropertyData>(investmentResponse);

      const userData = getApiData<UserData>(userResponse);

      setProperty(propertyData);
      setInvestmentProperty(investmentData);
      setUser(userData);

      if (investmentData) {
        const maxShares = Math.max(
          1,
          Math.min(investmentData.available_shares, 1),
        );

        setShares(maxShares);
      }

      await loadNotifications();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [loadNotifications, selectedPropertyId]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const verifyPayment = useCallback(
    async (reference: string) => {
      if (!reference) {
        return;
      }

      setIsVerifyingPayment(true);
      setError("");

      try {
        const response = await api<PaymentVerificationResponse>(
          `/payment/verify/${encodeURIComponent(reference)}`,
        );

        const data =
          getApiData<PaymentVerificationResponse>(response) ||
          (response as PaymentVerificationResponse);

        setPaymentReferenceValue(
          data.reference || reference,
        );

        if (data.status === "in_escrow") {
          setPaymentVerified(true);
          setConfirmed(true);
          setSuccessMessage(
            "Payment verified successfully. Your funds are now held in escrow.",
          );
        } else {
          setSuccessMessage(
            data.message ||
              "Payment verification completed.",
          );
        }
      } catch (verificationError) {
        setError(getErrorMessage(verificationError));
      } finally {
        setIsVerifyingPayment(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (paymentReference) {
      void verifyPayment(paymentReference);
    }
  }, [paymentReference, verifyPayment]);

  const toggleDeclaration = (key: DeclarationKey) => {
    setAccepted((current) => ({
      ...current,
      [key]: !current[key],
    }));

    setError("");
    setSuccessMessage("");
  };

  const handleShareChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const value = Number(event.target.value);

    if (!Number.isFinite(value)) {
      return;
    }

    const nextValue = Math.floor(value);

    setShares(
      Math.max(
        1,
        Math.min(
          availableShares || 1,
          nextValue,
        ),
      ),
    );

    setError("");
    setSuccessMessage("");
  };

  const handleConfirm = async () => {
    if (!selectedPropertyId) {
      setError("A property is required before confirming the investment.");
      return;
    }

    if (!allAccepted) {
      setError("Please accept all declarations before continuing.");
      return;
    }

    if (
      !investmentProperty ||
      investmentProperty.available_shares < 1
    ) {
      setError("There are currently no available investment shares.");
      return;
    }

    if (
      shares < 1 ||
      shares > investmentProperty.available_shares
    ) {
      setError(
        `Please select between 1 and ${investmentProperty.available_shares} available shares.`,
      );
      return;
    }

    setIsConfirming(true);
    setError("");
    setSuccessMessage("");

    try {
      const investmentResponse =
        await api<InvestmentResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: selectedPropertyId,
              shares,
            }),
          },
        );

      const investmentData =
        getApiData<InvestmentResponse["data"]>(
          investmentResponse,
        );

      const investment =
        investmentData?.investment;

      const investmentAmount = Number(
        investment?.total_amount ?? selectedAmount,
      );

      if (
        !Number.isFinite(investmentAmount) ||
        investmentAmount <= 0
      ) {
        throw new Error(
          "Investment was created, but a valid payment amount was not returned.",
        );
      }

      const callbackUrl =
        `${window.location.origin}/payment/callback`;

      const paymentResponse =
        await api<PaymentInitializationResponse>(
          "/payment/initialize-payment",
          {
            method: "POST",
            body: JSON.stringify({
              amount: investmentAmount,
              type: "property_purchase",
              property_id: selectedPropertyId,
              currency,
              callback_url: callbackUrl,
            }),
          },
        );

      const paymentData =
        getApiData<PaymentInitializationResponse>(
          paymentResponse,
        ) ||
        (paymentResponse as PaymentInitializationResponse);

      if (!paymentData?.authorization_url) {
        throw new Error(
          "Payment initialization succeeded, but no Paystack authorization URL was returned.",
        );
      }

      if (paymentData.reference) {
        setPaymentReferenceValue(paymentData.reference);
      }

      setConfirmed(true);
      setSuccessMessage(
        "Investment created successfully. Redirecting you to secure payment...",
      );

      window.location.assign(
        paymentData.authorization_url,
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleSaveDraft = () => {
    if (!selectedPropertyId) {
      setError("A property is required before saving this draft.");
      return;
    }

    const draft = {
      property_id: selectedPropertyId,
      shares,
      accepted,
      saved_at: new Date().toISOString(),
    };

    localStorage.setItem(
      "domyheritage_investment_draft",
      JSON.stringify(draft),
    );

    setSuccessMessage(
      "Investment selections saved locally as a draft.",
    );
    setError("");
  };

  const markNotificationRead = async (
    notificationId: string,
  ) => {
    try {
      await api(
        `/notification/${encodeURIComponent(
          notificationId,
        )}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch (notificationError) {
      setError(getErrorMessage(notificationError));
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch (notificationError) {
      setError(getErrorMessage(notificationError));
    }
  };

  const handleBackToProperty = () => {
    if (selectedPropertyId) {
      navigate(
        `/property/${encodeURIComponent(
          selectedPropertyId,
        )}`,
      );
      return;
    }

    navigate(-1);
  };

  const propertyTitle =
    property?.property_title ||
    investmentProperty?.property_title ||
    "Property Investment";

  const investmentType =
    property?.property_category ||
    property?.property_type ||
    "Fractional";

  const propertyStatus =
    property?.is_verified ||
    property?.status === "approved"
      ? "VERIFIED"
      : property?.status || "PROPERTY";

  const yieldValue =
    investmentProperty &&
    investmentProperty.total_shares > 0
      ? `${investmentProperty.percentage_sold.toFixed(1)}% sold`
      : "Fractional";

  if (isLoading) {
    return (
      <main className="flex min-h-full items-center justify-center bg-[#f7f9fc] px-5 py-16 text-[#191c1e]">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#00366c]/15 border-t-[#00366c]" />
          <p className="text-sm font-semibold text-[#00366c]">
            Preparing for DomyHeritage
          </p>
          <p className="mt-1 text-xs text-[#737782]">
            Loading property and investment details...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1280px] px-5 py-8 md:px-12 md:py-10">
        <section className="mb-8 flex flex-col gap-6 lg:mb-10 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <button
              type="button"
              onClick={handleBackToProperty}
              className="mb-4 text-xs font-semibold text-[#00366c] hover:underline"
            >
              ← Back to property
            </button>

            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#795900]">
              Investment Finalization
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
              Finalize Investment
            </h1>

            <p className="mt-2 text-sm text-[#424751] md:text-base">
              {propertyTitle}
            </p>

            {user && (
              <p className="mt-1 text-xs text-[#737782]">
                Investor:{" "}
                <span className="font-semibold">
                  {[user.first_name, user.last_name]
                    .filter(Boolean)
                    .join(" ") || user.email}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            <ProgressStep
              number="1"
              label="Amount"
              complete
            />
            <ProgressLine />
            <ProgressStep
              number="2"
              label="Identity"
              complete={Boolean(user)}
            />
            <ProgressLine />
            <ProgressStep
              number="3"
              label="Review"
              active={!confirmed}
              complete={confirmed}
            />
          </div>
        </section>

        {(error || successMessage) && (
          <section
            className={[
              "mb-6 rounded-xl border px-4 py-3 text-sm",
              error
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-green-200 bg-green-50 text-green-700",
            ].join(" ")}
          >
            <div className="flex items-start justify-between gap-4">
              <p>{error || successMessage}</p>

              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccessMessage("");
                }}
                className="shrink-0"
                aria-label="Dismiss message"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {paymentVerified && (
          <section className="mb-6 rounded-xl border border-green-200 bg-green-50 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Check className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-bold text-green-800">
                  Payment Verified
                </h2>

                <p className="mt-1 text-sm text-green-700">
                  Your payment has been verified and the funds are held
                  in escrow.
                </p>

                {paymentReferenceValue && (
                  <p className="mt-2 text-xs text-green-700">
                    Reference:{" "}
                    <span className="font-semibold">
                      {paymentReferenceValue}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {isVerifyingPayment && (
          <section className="mb-6 rounded-xl border border-[#c2c6d2] bg-white p-4">
            <div className="flex items-center gap-3 text-sm text-[#00366c]">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#00366c]/20 border-t-[#00366c]" />
              Verifying your payment...
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="overflow-hidden rounded-xl border border-[#c2c6d2] bg-white shadow-sm transition-shadow hover:shadow-md">
              <div className="relative h-56 w-full overflow-hidden md:h-64">
                <img
                  src={propertyImage}
                  alt={propertyTitle}
                  className="h-full w-full object-cover"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#001b3c]/55 via-transparent to-transparent" />

                <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-[#00366c] px-3 py-1.5 text-xs font-bold text-white shadow-sm">
                  <Verified className="h-4 w-4" />
                  {String(propertyStatus).toUpperCase()}
                </div>
              </div>

              <div className="p-5 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-[#00366c] md:text-2xl">
                      {propertyTitle}
                    </h2>

                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#424751]">
                      <MapPin className="h-4 w-4" />
                      {propertyLocation || "Property location unavailable"}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] font-medium uppercase tracking-wider text-[#737782]">
                      Investment Type
                    </span>

                    <span className="font-bold text-[#00366c]">
                      {investmentType}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#c2c6d2] py-4">
                  <PropertyMetric
                    label="Share Price"
                    value={formatMoney(
                      investmentProperty?.price_per_share,
                      currency,
                    )}
                    gold
                  />

                  <PropertyMetric
                    label="Available"
                    value={
                      investmentProperty
                        ? investmentProperty.available_shares.toLocaleString()
                        : "—"
                    }
                  />

                  <PropertyMetric
                    label="Sold"
                    value={yieldValue}
                  />
                </div>

                {property?.property_description && (
                  <p className="mt-5 text-sm leading-6 text-[#424751]">
                    {property.property_description}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-[#c2c6d2] bg-white p-5 md:p-6">
              <div className="mb-5 flex items-center gap-2">
                <Gavel className="h-5 w-5 text-[#00366c]" />

                <h2 className="text-sm font-bold uppercase tracking-wide text-[#00366c]">
                  Legal Compliance & Declarations
                </h2>
              </div>

              <div className="space-y-3">
                {declarations.map((declaration) => {
                  const isSelected =
                    accepted[declaration.key];

                  return (
                    <label
                      key={declaration.key}
                      className={[
                        "flex cursor-pointer items-start gap-4 rounded-lg border p-4 transition-colors",
                        isSelected
                          ? "border-[#00366c] bg-[#00366c]/5"
                          : "border-[#c2c6d2] hover:bg-[#f2f4f7]",
                      ].join(" ")}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() =>
                          toggleDeclaration(
                            declaration.key,
                          )
                        }
                        className="mt-1 h-5 w-5 rounded border-[#737782] text-[#00366c] focus:ring-[#00366c]"
                      />

                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-[#191c1e]">
                          {declaration.title}
                        </span>

                        <span className="mt-1 block text-xs leading-5 text-[#424751] md:text-sm">
                          {declaration.description}
                        </span>
                      </span>

                      {isSelected && (
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />
                      )}
                    </label>
                  );
                })}
              </div>

              <div className="mt-5 rounded-lg border border-[#c2c6d2] bg-[#f7f9fc] p-4">
                <p className="text-xs leading-5 text-[#424751]">
                  By confirming this investment, you acknowledge that the
                  information supplied is accurate and authorize DomyHeritage
                  to proceed with the applicable investment and payment
                  workflow.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:col-span-5">
            <section className="relative overflow-hidden rounded-xl bg-[#00366c] p-5 text-white shadow-xl md:p-6">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.08]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 2px 2px, white 1px, transparent 0)",
                  backgroundSize: "24px 24px",
                }}
              />

              <div className="relative">
                <div className="mb-6 flex items-center justify-between">
                  <h2 className="text-xl font-semibold">
                    Investment Breakdown
                  </h2>

                  <span className="rounded bg-white/15 px-2 py-1 text-xs font-semibold">
                    {currency}
                  </span>
                </div>

                <div className="mb-5 rounded-xl border border-white/15 bg-white/10 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-white/65">
                        Investment Shares
                      </p>

                      <p className="mt-1 text-sm font-semibold">
                        {availableShares.toLocaleString()} available
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setShares((current) =>
                            Math.max(1, current - 1),
                          )
                        }
                        disabled={shares <= 1}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-lg disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Decrease shares"
                      >
                        −
                      </button>

                      <input
                        type="number"
                        min={1}
                        max={availableShares || 1}
                        value={shares}
                        onChange={handleShareChange}
                        className="h-9 w-20 rounded-lg border border-white/20 bg-white px-2 text-center font-bold text-[#00366c] outline-none"
                        aria-label="Number of shares"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShares((current) =>
                            Math.min(
                              availableShares || 1,
                              current + 1,
                            ),
                          )
                        }
                        disabled={
                          shares >= availableShares ||
                          availableShares < 1
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-lg disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Increase shares"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <BreakdownRow
                    label="Price Per Share"
                    value={formatMoney(
                      investmentProperty?.price_per_share,
                      currency,
                    )}
                  />

                  <BreakdownRow
                    label={`Selected Shares (${shares})`}
                    value={formatMoney(
                      selectedAmount,
                      currency,
                    )}
                  />

                  <BreakdownRow
                    label="Investment Allocation"
                    value={`${investmentProperty?.percentage_sold?.toFixed(1) ?? "0.0"}% sold`}
                    bordered
                  />

                  <div className="flex items-end justify-between pt-2">
                    <div>
                      <span className="block text-[11px] uppercase tracking-[0.16em] text-white/65">
                        Total Investment
                      </span>

                      <span className="text-3xl font-bold tracking-tight md:text-4xl">
                        {formatMoney(
                          selectedAmount,
                          currency,
                        )}
                      </span>
                    </div>

                    <span className="rounded bg-[#ffc641] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#261a00]">
                      Fractional
                    </span>
                  </div>
                </div>

                <div className="mt-8 space-y-3">
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={
                      !allAccepted ||
                      isConfirming ||
                      confirmed ||
                      availableShares < 1
                    }
                    className={[
                      "flex w-full items-center justify-center gap-2 rounded-xl px-4 py-4 text-base font-bold shadow-lg transition-all",
                      allAccepted &&
                      !confirmed &&
                      availableShares > 0
                        ? "bg-[#ffc641] text-[#261a00] hover:brightness-105 active:scale-[0.99]"
                        : "cursor-not-allowed bg-white/20 text-white/55",
                    ].join(" ")}
                  >
                    {isConfirming ? (
                      <>
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#261a00]/30 border-t-[#261a00]" />
                        Creating Investment...
                      </>
                    ) : confirmed && paymentVerified ? (
                      <>
                        <Check className="h-5 w-5" />
                        Payment Verified
                      </>
                    ) : confirmed ? (
                      <>
                        <Check className="h-5 w-5" />
                        Investment Created
                      </>
                    ) : (
                      <>
                        <Lock className="h-5 w-5" />
                        Confirm Investment
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="w-full rounded-xl border border-white/25 bg-transparent px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10"
                  >
                    Save as Draft
                  </button>
                </div>

                {!allAccepted && !confirmed && (
                  <p className="mt-3 text-center text-xs text-white/60">
                    Accept all declarations to enable confirmation.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-white/60">
                  <div className="flex items-center gap-1.5">
                    <Shield className="h-4 w-4" />
                    Secure Payment
                  </div>

                  <span className="hidden h-3 w-px bg-white/20 sm:block" />

                  <div className="flex items-center gap-1.5">
                    <BadgeCheck className="h-4 w-4" />
                    Verified Workflow
                  </div>
                </div>
              </div>
            </section>

            <section className="flex gap-4 rounded-xl border border-[#795900]/20 bg-[#795900]/5 p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#ffc641]/20">
                <TrendingUp className="h-5 w-5 text-[#795900]" />
              </div>

              <div>
                <p className="text-sm font-semibold text-[#795900]">
                  Investor Insight
                </p>

                <p className="mt-1 text-xs leading-5 text-[#424751]">
                  This fractional investment is based on the live
                  investment availability returned by the DomyHeritage
                  backend.
                </p>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SecurityItem
                icon={<Verified className="h-4 w-4" />}
                title="Property Verified"
                description={
                  property?.is_verified
                    ? "Property verification confirmed"
                    : "Property verification status returned by backend"
                }
              />

              <SecurityItem
                icon={<Shield className="h-4 w-4" />}
                title="Secure Transaction"
                description="Investment and payment processed through the protected API workflow"
              />
            </section>

            <section className="relative rounded-xl border border-[#c2c6d2] bg-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-[#00366c]" />

                  <p className="text-sm font-bold text-[#00366c]">
                    Notifications
                  </p>

                  {unreadNotifications > 0 && (
                    <span className="rounded-full bg-[#00366c] px-2 py-0.5 text-[10px] font-bold text-white">
                      {unreadNotifications}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowNotifications((current) => !current)
                  }
                  className="text-xs font-semibold text-[#00366c] hover:underline"
                >
                  {showNotifications ? "Hide" : "View"}
                </button>
              </div>

              {showNotifications && (
                <div className="mt-4 space-y-3">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#737782]">
                      No notifications available.
                    </p>
                  ) : (
                    <>
                      {unreadNotifications > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-semibold text-[#00366c] hover:underline"
                        >
                          Mark all as read
                        </button>
                      )}

                      <div className="max-h-64 space-y-2 overflow-y-auto">
                        {notifications.map(
                          (notification) => (
                            <button
                              key={notification.id}
                              type="button"
                              onClick={() => {
                                if (
                                  !notification.is_read
                                ) {
                                  void markNotificationRead(
                                    notification.id,
                                  );
                                }
                              }}
                              className={[
                                "w-full rounded-lg border p-3 text-left transition-colors",
                                notification.is_read
                                  ? "border-[#e0e3e6] bg-white"
                                  : "border-[#00366c]/20 bg-[#00366c]/5",
                              ].join(" ")}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-xs font-semibold text-[#00366c]">
                                    {notification.title}
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                                    {notification.message}
                                  </p>

                                  <p className="mt-1 text-[10px] text-[#737782]">
                                    {formatDate(
                                      notification.created_at,
                                    )}
                                  </p>
                                </div>

                                {!notification.is_read && (
                                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                                )}
                              </div>
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function ProgressStep({
  number,
  label,
  active = false,
  complete = false,
}: {
  number: string;
  label: string;
  active?: boolean;
  complete?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={[
          "flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold",
          active
            ? "bg-[#ffc641] text-[#261a00] ring-2 ring-[#795900]/20 ring-offset-2"
            : complete
              ? "bg-[#00366c] text-white"
              : "bg-[#e0e3e6] text-[#737782]",
        ].join(" ")}
      >
        {complete && active ? (
          <Check className="h-4 w-4" />
        ) : (
          number
        )}
      </span>

      <span
        className={[
          "hidden text-xs md:block",
          active || complete
            ? "font-semibold text-[#00366c]"
            : "text-[#737782]",
        ].join(" ")}
      >
        {label}
      </span>
    </div>
  );
}

function ProgressLine() {
  return (
    <div className="h-px w-5 bg-[#c2c6d2] sm:w-8" />
  );
}

function PropertyMetric({
  label,
  value,
  gold = false,
}: {
  label: string;
  value: string;
  gold?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium text-[#737782]">
        {label}
      </p>

      <p
        className={[
          "mt-1 text-sm font-bold md:text-base",
          gold ? "text-[#795900]" : "text-[#00366c]",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}

function BreakdownRow({
  label,
  value,
  bordered = false,
}: {
  label: string;
  value: string;
  bordered?: boolean;
}) {
  return (
    <div
      className={[
        "flex items-center justify-between gap-4 text-sm",
        bordered
          ? "border-b border-white/20 pb-4"
          : "",
      ].join(" ")}
    >
      <span className="text-white/75">{label}</span>
      <span className="font-bold text-white">{value}</span>
    </div>
  );
}

function SecurityItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-[#c2c6d2] bg-white p-4">
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
        {icon}
      </div>

      <p className="text-sm font-semibold text-[#00366c]">
        {title}
      </p>

      <p className="mt-1 text-xs leading-4 text-[#737782]">
        {description}
      </p>
    </div>
  );
}
