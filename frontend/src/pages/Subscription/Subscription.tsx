import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Crown,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  Trash2,
} from "lucide-react";

import { api } from "../../services/api";

type SubscriptionPlan = {
  id: string;
  name: string;
  description?: string;
  price?: number | string;
  currency?: string;
  duration?: number | string;
  features?: string[] | string;
  properties_limit?: number | string;
  listing_duration?: number | string;
  media_uploads?: number | string;
  inquiries?: number | string;
  exposure?: string;
  email_support?: boolean;
};

type CurrentSubscription = {
  id?: string;
  user_id?: string;
  plan_id?: string;
  is_active?: boolean;
  expires_at?: string;
  plan?: SubscriptionPlan | null;
};

type ApiEnvelope<T> = {
  data?: T;
  message?: string;
  success?: boolean;
};

type PaymentInitialization = {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

type SubscriptionMutation = {
  message?: string;
  subscription?: CurrentSubscription;
};

type PendingSubscription = {
  planId: string;
  reference?: string;
  planName: string;
  amount: number;
  currency: string;
};

type RouteState = {
  planId?: string;
  plan?: SubscriptionPlan;
};

const PENDING_SUBSCRIPTION_KEY = "domyheritage_subscription_pending";
const FALLBACK_CURRENCY = "NGN";

function unwrap<T>(input: unknown): T {
  let value = input;

  for (let index = 0; index < 4; index += 1) {
    if (
      value &&
      typeof value === "object" &&
      "data" in (value as Record<string, unknown>)
    ) {
      const next = (value as ApiEnvelope<unknown>).data;

      if (next === undefined) {
        break;
      }

      value = next;
      continue;
    }

    break;
  }

  return value as T;
}

function extractPlans(input: unknown): SubscriptionPlan[] {
  const value = unwrap<unknown>(input);

  if (Array.isArray(value)) {
    return value as SubscriptionPlan[];
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const record = value as Record<string, unknown>;

  for (const key of ["plans", "items", "results"]) {
    if (Array.isArray(record[key])) {
      return record[key] as SubscriptionPlan[];
    }
  }

  return [];
}

function extractSubscription(input: unknown): CurrentSubscription | null {
  const value = unwrap<unknown>(input);

  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;

  if (
    record.subscription &&
    typeof record.subscription === "object"
  ) {
    return record.subscription as CurrentSubscription;
  }

  if ("plan_id" in record || "is_active" in record || "expires_at" in record) {
    return value as CurrentSubscription;
  }

  return null;
}

function readPendingSubscription(): PendingSubscription | null {
  try {
    const raw = localStorage.getItem(PENDING_SUBSCRIPTION_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as PendingSubscription;

    if (
      !parsed ||
      typeof parsed.planId !== "string" ||
      !parsed.planId
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function getPlanPrice(plan: SubscriptionPlan): number {
  const price = Number(plan.price);
  return Number.isFinite(price) ? price : 0;
}

function formatMoney(amount: number, currency?: string): string {
  const code = currency?.trim().toUpperCase() || FALLBACK_CURRENCY;

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString("en-NG")}`;
  }
}

function getPlanFeatures(plan: SubscriptionPlan): string[] {
  const features: string[] = [];

  if (Array.isArray(plan.features)) {
    features.push(...plan.features.filter(
      (feature): feature is string => typeof feature === "string",
    ));
  } else if (typeof plan.features === "string" && plan.features.trim()) {
    features.push(
      ...plan.features
        .split(/\r?\n|,/)
        .map((feature) => feature.trim())
        .filter(Boolean),
    );
  }

  if (plan.properties_limit !== undefined) {
    features.push(`Property limit: ${plan.properties_limit}`);
  }

  if (plan.listing_duration !== undefined) {
    features.push(`Listing duration: ${plan.listing_duration}`);
  }

  if (plan.media_uploads !== undefined) {
    features.push(`Media uploads: ${plan.media_uploads}`);
  }

  if (plan.inquiries !== undefined) {
    features.push(`Inquiries: ${plan.inquiries}`);
  }

  if (plan.exposure) {
    features.push(`Exposure: ${plan.exposure}`);
  }

  if (plan.email_support !== undefined) {
    features.push(
      plan.email_support ? "Email support included" : "No email support",
    );
  }

  return [...new Set(features)];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export default function Subscription() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const routeState = (location.state ?? {}) as RouteState;
  const pendingAtStart = readPendingSubscription();

  const callbackReference =
    searchParams.get("reference") ||
    searchParams.get("trxref") ||
    searchParams.get("payment_reference") ||
    "";

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [currentSubscription, setCurrentSubscription] =
    useState<CurrentSubscription | null>(null);

  const [selectedPlanId, setSelectedPlanId] = useState(
    routeState.planId ||
      searchParams.get("plan_id") ||
      pendingAtStart?.planId ||
      routeState.plan?.id ||
      "",
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingSubscription, setDeletingSubscription] = useState(false);
  const [paying, setPaying] = useState(false);
  const [validating, setValidating] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");

  const [validationReference, setValidationReference] =
    useState(callbackReference);

  const validationAttempted = useRef("");

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ??
      (routeState.plan?.id === selectedPlanId ? routeState.plan : undefined),
    [plans, selectedPlanId, routeState.plan],
  );

  const loadSubscriptionData = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [plansResponse, subscriptionResponse] = await Promise.all([
        api<unknown>("/plan", { method: "GET" }),
        api<unknown>("/user/my-subscription", { method: "GET" }),
      ]);

      const loadedPlans = extractPlans(plansResponse);
      const loadedSubscription = extractSubscription(subscriptionResponse);

      setPlans(loadedPlans);
      setCurrentSubscription(loadedSubscription);

      setSelectedPlanId((current) => {
        if (current && loadedPlans.some((plan) => plan.id === current)) {
          return current;
        }

        if (
          routeState.planId &&
          loadedPlans.some((plan) => plan.id === routeState.planId)
        ) {
          return routeState.planId;
        }

        if (
          routeState.plan?.id &&
          loadedPlans.some((plan) => plan.id === routeState.plan?.id)
        ) {
          return routeState.plan.id;
        }

        return current || loadedPlans[0]?.id || "";
      });
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to load subscription plans. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [routeState.planId, routeState.plan]);

  const deleteSubscription = async () => {
    if (!currentSubscription || deletingSubscription) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete your current subscription? This action cannot be undone.",
    );

    if (!confirmed) {
      return;
    }

    setDeletingSubscription(true);
    setError("");
    setNotice("");
    setSuccess("");

    try {
      await api<unknown>("/subscription", {
        method: "DELETE",
      });

      setCurrentSubscription(null);
      setSuccess("Your subscription has been deleted successfully.");
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to delete your subscription. Please try again.",
        ),
      );
    } finally {
      setDeletingSubscription(false);
    }
  };

  const validateSubscription = useCallback(async (reference: string) => {
    if (!reference.trim()) {
      setError("The payment reference is missing.");
      return;
    }

    setValidating(true);
    setError("");
    setNotice("");
    setSuccess("");

    try {
      const response = await api<unknown>("/subscription/validate-subscription", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reference: reference.trim(),
        }),
      });

      const result = unwrap<SubscriptionMutation>(response);

      setSuccess(
        result?.message ||
          "Your subscription has been validated successfully.",
      );

      setNotice("");
      localStorage.removeItem(PENDING_SUBSCRIPTION_KEY);

      await loadSubscriptionData(true);
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Subscription validation failed. If you completed payment, retry validation in a moment.",
        ),
      );
    } finally {
      setValidating(false);
    }
  }, [loadSubscriptionData]);

  useEffect(() => {
    void loadSubscriptionData();
  }, [loadSubscriptionData]);

  useEffect(() => {
    if (!callbackReference) {
      return;
    }

    setValidationReference(callbackReference);

    if (validationAttempted.current === callbackReference) {
      return;
    }

    validationAttempted.current = callbackReference;

    void validateSubscription(callbackReference);
  }, [callbackReference, validateSubscription]);

  const handleSubscribe = async () => {
    setError("");
    setNotice("");
    setSuccess("");

    if (!localStorage.getItem("access_token")) {
      navigate("/login", {
        state: {
          from: `${location.pathname}${location.search}`,
        },
      });
      return;
    }

    if (!selectedPlan) {
      setError("Select a subscription plan to continue.");
      return;
    }

    const amount = getPlanPrice(selectedPlan);
    const currency =
      selectedPlan.currency?.trim().toUpperCase() || FALLBACK_CURRENCY;

    if (!selectedPlan.id) {
      setError("This plan does not have a valid plan ID.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError(
        "This plan does not have a valid payable price. Please contact support.",
      );
      return;
    }

    setPaying(true);

    try {
      const callbackUrl = new URL(
        "/subscription",
        window.location.origin,
      );

      callbackUrl.searchParams.set("plan_id", selectedPlan.id);

      const paymentResponse = await api<unknown>(
        "/payment/initialize-payment",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount,
            type: "subscription",
            currency,
            callback_url: callbackUrl.toString(),
          }),
        },
      );

      const payment = unwrap<PaymentInitialization>(paymentResponse);

      if (!payment?.reference) {
        throw new Error(
          "The payment service did not return a payment reference. Please try again.",
        );
      }

      const pending: PendingSubscription = {
        planId: selectedPlan.id,
        reference: payment.reference,
        planName: selectedPlan.name,
        amount,
        currency,
      };

      localStorage.setItem(
        PENDING_SUBSCRIPTION_KEY,
        JSON.stringify(pending),
      );

      setValidationReference(payment.reference);

      /*
       * Register the selected plan against the payment reference before
       * redirecting to Paystack. This endpoint does not process payment.
       */
      const subscriptionResponse = await api<unknown>(
        "/subscription/subscribe-to-plan",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            plan_id: selectedPlan.id,
            reference: payment.reference,
          }),
        },
      );

      const mutation = unwrap<SubscriptionMutation>(subscriptionResponse);

      if (payment.authorization_url) {
        window.location.assign(payment.authorization_url);
        return;
      }

      setNotice(
        mutation?.message ||
          payment.message ||
          "The subscription request was created, but the payment authorization URL was not returned.",
      );

      setError(
        "Payment authorization is unavailable. Please refresh and try again or contact support.",
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to start your subscription payment. Please try again.",
        ),
      );
    } finally {
      setPaying(false);
    }
  };

  const currentPlanName =
    currentSubscription?.plan?.name ||
    plans.find((plan) => plan.id === currentSubscription?.plan_id)?.name;

  const isCurrentPlan =
    Boolean(selectedPlanId) &&
    currentSubscription?.is_active === true &&
    currentSubscription?.plan_id === selectedPlanId;

  const pendingSubscription = readPendingSubscription();

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-8 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 rounded-xl border border-[#00366c]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#1265a8] px-6 py-9 text-white sm:px-10 sm:py-12">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-sm">
                  <Crown size={16} className="text-[#ffc641]" />
                  DomyHeritage Membership
                </div>

                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Choose your subscription
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                  Select a plan that matches your property goals and unlock
                  the features available to your account.
                </p>
              </div>

              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                <ShieldCheck size={34} className="text-[#ffc641]" />
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-8">
            {currentSubscription && (
              <section className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    size={22}
                    className="mt-0.5 shrink-0 text-emerald-600"
                  />

                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-emerald-900">
                      Your current subscription
                    </h2>

                    <p className="mt-1 text-sm text-emerald-800">
                      {currentPlanName || "Subscription plan"}
                      {" · "}
                      {currentSubscription.is_active
                        ? "Active"
                        : "Pending or inactive"}
                    </p>

                    {currentSubscription.expires_at && (
                      <p className="mt-1 text-sm text-emerald-700">
                        Expires:{" "}
                        {new Date(
                          currentSubscription.expires_at,
                        ).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void loadSubscriptionData(true)}
                    disabled={refreshing}
                    aria-label="Refresh subscription"
                    className="rounded-lg p-2 text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {refreshing ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <RefreshCw size={18} />
                    )}
                  </button>
                                      <button
                                        type="button"
                                        onClick={() => void deleteSubscription()}
                                        disabled={deletingSubscription}
                                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {deletingSubscription ? (
                                          <Loader2 size={16} className="animate-spin" />
                                        ) : (
                                          <Trash2 size={16} />
                                        )}
                                        {deletingSubscription ? "Deleting..." : "Delete"}
                                      </button>
                </div>
              </section>
            )}

            {success && (
              <div
                role="status"
                className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
              >
                <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">Subscription update</p>
                  <p className="mt-1">{success}</p>
                </div>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <Clock3 size={20} className="mt-0.5 shrink-0" />
                <p>{notice}</p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <TriangleAlert size={20} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p>{error}</p>

                  {validationReference && (
                    <button
                      type="button"
                      onClick={() =>
                        void validateSubscription(validationReference)
                      }
                      disabled={validating}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      {validating ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <RefreshCw size={16} />
                      )}
                      Retry subscription validation
                    </button>
                  )}
                </div>
              </div>
            )}

            {callbackReference && validating && (
              <div className="mb-6 flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                <Loader2 size={20} className="animate-spin" />
                Confirming your payment and validating your subscription…
              </div>
            )}

            {pendingSubscription?.reference && !callbackReference && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <Clock3 size={20} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">A subscription payment is pending</p>
                  <p className="mt-1">
                    Plan: {pendingSubscription.planName}. If you have completed
                    payment but were not returned to this page, retry validation
                    using your payment reference.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      void validateSubscription(pendingSubscription.reference!)
                    }
                    disabled={validating}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 font-semibold transition hover:bg-amber-100 disabled:opacity-50"
                  >
                    {validating ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <RefreshCw size={16} />
                    )}
                    Validate pending subscription
                  </button>
                </div>
              </div>
            )}

            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Available plans
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Select a plan to see its price and features.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadSubscriptionData(true)}
                disabled={loading || refreshing}
                className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#00366c]/20 px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:opacity-50 sm:self-auto"
              >
                {refreshing ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <RefreshCw size={16} />
                )}
                Refresh plans
              </button>
            </div>

            {loading ? (
              <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 size={30} className="animate-spin text-[#00366c]" />
                <p className="text-sm">Loading subscription plans…</p>
              </div>
            ) : plans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center">
                <CreditCard
                  size={32}
                  className="mx-auto mb-3 text-slate-400"
                />
                <h3 className="font-semibold text-slate-800">
                  No subscription plans available
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  We could not find any plans. Please refresh or try again later.
                </p>
                <button
                  type="button"
                  onClick={() => void loadSubscriptionData(true)}
                  className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {plans.map((plan) => {
                  const isSelected = plan.id === selectedPlanId;
                  const isActive =
                    currentSubscription?.is_active === true &&
                    currentSubscription.plan_id === plan.id;

                  const features = getPlanFeatures(plan);
                  const price = getPlanPrice(plan);

                  return (
                    <article
                      key={plan.id}
                      className={`relative flex flex-col rounded-2xl border p-5 transition sm:p-6 ${
                        isSelected
                          ? "border-[#00366c] bg-blue-50/50 shadow-md ring-2 ring-[#00366c]/10"
                          : "border-slate-200 bg-white hover:border-[#00366c]/40 hover:shadow-sm"
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-[#00366c] px-2.5 py-1 text-xs font-semibold text-white">
                          <Check size={13} />
                          Selected
                        </span>
                      )}

                      {isActive && (
                        <span className="mb-3 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 size={13} />
                          Current plan
                        </span>
                      )}

                      <h3 className="pr-16 text-lg font-bold text-slate-900">
                        {plan.name || "Subscription plan"}
                      </h3>

                      {plan.description && (
                        <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">
                          {plan.description}
                        </p>
                      )}

                      <div className="mt-5 border-b border-slate-200 pb-5">
                        <p className="text-3xl font-bold tracking-tight text-[#00366c]">
                          {formatMoney(price, plan.currency)}
                        </p>

                        {plan.duration !== undefined &&
                          plan.duration !== null && (
                            <p className="mt-1 text-sm text-slate-500">
                              Duration: {plan.duration}
                            </p>
                          )}
                      </div>

                      <div className="flex-1 py-5">
                        <h4 className="mb-3 text-sm font-semibold text-slate-800">
                          Plan features
                        </h4>

                        {features.length > 0 ? (
                          <ul className="space-y-3">
                            {features.map((feature, index) => (
                              <li
                                key={`${plan.id}-${index}`}
                                className="flex items-start gap-2.5 text-sm text-slate-600"
                              >
                                <Check
                                  size={17}
                                  className="mt-0.5 shrink-0 text-emerald-600"
                                />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-slate-500">
                            Contact support for more information about this plan.
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlanId(plan.id);
                          setError("");
                          setNotice("");
                        }}
                        aria-pressed={isSelected}
                        className={`mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                          isSelected
                            ? "border-[#00366c] bg-[#00366c] text-white hover:bg-[#0b4d91]"
                            : "border-[#00366c] bg-white text-[#00366c] hover:bg-blue-50"
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check size={17} />
                            Selected plan
                          </>
                        ) : (
                          "Choose this plan"
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            {!loading && selectedPlan && (
              <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Selected subscription
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-slate-900">
                      {selectedPlan.name}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {formatMoney(
                        getPlanPrice(selectedPlan),
                        selectedPlan.currency,
                      )}
                      {selectedPlan.duration !== undefined &&
                        ` · Duration: ${selectedPlan.duration}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSubscribe()}
                    disabled={paying || validating || isCurrentPlan}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {paying ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Preparing payment…
                      </>
                    ) : validating ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Validating…
                      </>
                    ) : isCurrentPlan ? (
                      <>
                        <CheckCircle2 size={18} />
                        Your current plan
                      </>
                    ) : (
                      <>
                        <CreditCard size={18} />
                        Continue to payment
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500">
                  <ShieldCheck
                    size={15}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />
                  Payment is processed through Paystack. Your subscription
                  will be validated when you return from checkout.
                </p>
              </section>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
