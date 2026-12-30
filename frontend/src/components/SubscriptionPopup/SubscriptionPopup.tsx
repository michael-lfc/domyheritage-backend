import {
  Check,
  Crown,
  Loader2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../../services/api";

interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string;
  price?: number | string;
  currency?: string;
  duration?: string;
  features?: string[];
  properties_limit?: number;
  listing_duration?: number;
  media_uploads?: number;
  inquiries?: number;
  exposure?: string;
  email_support?: boolean;
}

interface CurrentSubscription {
  id?: string;
  user_id?: string;
  plan_id?: string;
  is_active?: boolean;
  expires_at?: string;
  plan?: SubscriptionPlan | null;
}

const LOGIN_EVENT = "domyheritage:login";
const OPEN_SUBSCRIPTION_EVENT = "domyheritage:open-subscription";

const unwrapApiData = <T,>(response: unknown): T | null => {
  let value: any = response;

  for (let index = 0; index < 4; index += 1) {
    if (
      value &&
      typeof value === "object" &&
      "data" in value
    ) {
      value = value.data;
    } else {
      break;
    }
  }

  return (value ?? null) as T | null;
};

const getPlansFromResponse = (
  response: unknown,
): SubscriptionPlan[] => {
  const data = unwrapApiData<any>(response);

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  if (Array.isArray(data?.plans)) {
    return data.plans;
  }

  return [];
};

const getSubscriptionFromResponse = (
  response: unknown,
): CurrentSubscription | null => {
  const data = unwrapApiData<any>(response);

  if (!data || typeof data !== "object") {
    return null;
  }

  if (data.subscription) {
    return data.subscription;
  }

  if (data.data?.subscription) {
    return data.data.subscription;
  }

  return data;
};

const formatPrice = (
  price: number | string | undefined,
  currency = "NGN",
) => {
  const numericPrice = Number(price ?? 0);

  if (!Number.isFinite(numericPrice)) {
    return "Contact us";
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency} ${numericPrice.toLocaleString()}`;
  }
};

const formatExpiry = (expiresAt?: string) => {
  if (!expiresAt) {
    return null;
  }

  const date = new Date(expiresAt);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const SubscriptionPopup = () => {
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscription, setSubscription] =
    useState<CurrentSubscription | null>(null);

  const [loading, setLoading] = useState(false);
  const [plansError, setPlansError] = useState("");
  const [subscriptionError, setSubscriptionError] =
    useState("");

  const showPopup = useCallback(async () => {
    if (!localStorage.getItem("access_token")) {
      return;
    }

    try {
      const response = await api("/user/my-subscription");
      const currentSubscription =
        getSubscriptionFromResponse(response);

      setSubscription(currentSubscription);

      if (currentSubscription?.is_active === true) {
        setOpen(false);
        navigate("/subscription");
        return;
      }

      setOpen(true);
    } catch {
      // Do not show the purchase popup if subscription status
      // cannot be verified. The subscription page can display
      // its own loading and error states.
      setOpen(false);
      navigate("/subscription");
    }
  }, [navigate]);

  const closePopup = useCallback(() => {
    setOpen(false);
  }, []);

  const loadSubscriptionData = useCallback(async () => {
    if (!localStorage.getItem("access_token")) {
      return;
    }

    setLoading(true);
    setPlansError("");
    setSubscriptionError("");

    const [plansResult, subscriptionResult] =
      await Promise.allSettled([
        api("/plan"),
        api("/user/my-subscription"),
      ]);

    if (plansResult.status === "fulfilled") {
      const fetchedPlans = getPlansFromResponse(
        plansResult.value,
      );

      setPlans(fetchedPlans);
    } else {
      setPlansError(
        "Unable to load subscription plans right now.",
      );
    }

    if (subscriptionResult.status === "fulfilled") {
      setSubscription(
        getSubscriptionFromResponse(
          subscriptionResult.value,
        ),
      );
    } else {
      setSubscriptionError(
        "Your current subscription could not be loaded.",
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const handleLogin = () => {
      void showPopup();
    };

    const handleOpenSubscription = () => {
      void showPopup();
    };

    window.addEventListener(LOGIN_EVENT, handleLogin);
    window.addEventListener(
      OPEN_SUBSCRIPTION_EVENT,
      handleOpenSubscription,
    );

    return () => {
      window.removeEventListener(LOGIN_EVENT, handleLogin);
      window.removeEventListener(
        OPEN_SUBSCRIPTION_EVENT,
        handleOpenSubscription,
      );
    };
  }, [showPopup]);

  useEffect(() => {
    if (!open) {
      return;
    }

    void loadSubscriptionData();
  }, [open, loadSubscriptionData]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePopup();
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [open, closePopup]);

  const activePlanId = subscription?.is_active
    ? subscription.plan_id
    : undefined;

  const currentPlanName = useMemo(() => {
    if (!subscription?.is_active) {
      return null;
    }

    return (
      subscription.plan?.name ||
      plans.find(
        (plan) => plan.id === subscription.plan_id,
      )?.name ||
      null
    );
  }, [plans, subscription]);

  const handleSubscribe = (
    plan: SubscriptionPlan,
  ) => {
    /*
     * The subscription API requires a real payment
     * reference:
     *
     * POST /subscription/subscribe-to-plan
     *
     * {
     *   plan_id: "...",
     *   reference: "..."
     * }
     *
     * Do not manufacture the payment reference here.
     * The subscription/payment page is responsible for
     * completing the real payment flow first.
     */

    closePopup();

    navigate("/subscription", {
      state: {
        planId: plan.id,
        plan,
      },
    });
  };

  if (!open) {
    return null;
  }

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-center justify-center
        bg-black/55
        p-4
        backdrop-blur-[3px]
      "
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-popup-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closePopup();
        }
      }}
    >
      <div
        className="
          relative
          flex max-h-[92vh]
          w-full max-w-5xl
          flex-col overflow-hidden
          rounded-3xl
          border border-outline-variant/60
          bg-surface
          shadow-2xl
        "
        onMouseDown={(event) => {
          event.stopPropagation();
        }}
      >
        <div
          className="
            flex shrink-0 items-start justify-between
            gap-4 border-b border-outline-variant/50
            bg-primary px-5 py-5 text-white
            sm:px-7
          "
        >
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="
                flex h-11 w-11 shrink-0
                items-center justify-center
                rounded-2xl bg-secondary-container
                text-on-secondary-container
              "
            >
              <Crown className="h-6 w-6" />
            </div>

            <div className="min-w-0">
              <p
                className="
                  text-[10px] font-bold uppercase
                  tracking-[0.18em] text-white/70
                "
              >
                DomyHeritage
              </p>

              <h2
                id="subscription-popup-title"
                className="
                  mt-1 text-xl font-bold tracking-tight
                  sm:text-2xl
                "
              >
                Subscription Plans
              </h2>

              <p className="mt-1 text-sm text-white/75">
                Unlock more features and greater exposure
                for your DomyHeritage activities.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close subscription popup"
            title="Close"
            onClick={closePopup}
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-full
              bg-white/10
              text-white
              transition
              hover:bg-white/20
              focus:outline-none
              focus:ring-2
              focus:ring-white/60
            "
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {subscription?.is_active && (
          <div
            className="
              mx-5 mt-4 flex shrink-0
              flex-col gap-2 rounded-2xl
              border border-primary/15
              bg-primary/5 px-4 py-3
              sm:mx-7 sm:flex-row
              sm:items-center sm:justify-between
            "
          >
            <div>
              <p
                className="
                  text-[10px] font-bold uppercase
                  tracking-[0.15em] text-primary
                "
              >
                Current subscription
              </p>

              <p className="mt-1 text-sm font-bold text-on-surface">
                {currentPlanName || "Active Plan"}
              </p>
            </div>

            {formatExpiry(subscription.expires_at) && (
              <p className="text-xs text-on-surface-variant">
                Expires{" "}
                <span className="font-semibold text-on-surface">
                  {formatExpiry(subscription.expires_at)}
                </span>
              </p>
            )}
          </div>
        )}

        <div
          className="
            min-h-0 flex-1 overflow-y-auto
            px-5 py-5 sm:px-7 sm:py-6
          "
        >
          {loading && plans.length === 0 ? (
            <div
              className="
                flex min-h-[260px]
                items-center justify-center
              "
            >
              <div className="text-center">
                <Loader2
                  className="
                    mx-auto h-8 w-8
                    animate-spin text-primary
                  "
                />

                <p className="mt-3 text-sm text-on-surface-variant">
                  Loading subscription plans...
                </p>
              </div>
            </div>
          ) : plansError && plans.length === 0 ? (
            <div
              className="
                flex min-h-[260px]
                items-center justify-center
              "
            >
              <div className="max-w-sm text-center">
                <p className="text-sm font-semibold text-on-surface">
                  Subscription plans are temporarily
                  unavailable.
                </p>

                <p className="mt-1 text-xs text-on-surface-variant">
                  {plansError}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    void loadSubscriptionData();
                  }}
                  className="
                    mt-4 rounded-xl
                    bg-primary px-4 py-2
                    text-sm font-bold text-white
                    transition hover:brightness-110
                  "
                >
                  Try Again
                </button>
              </div>
            </div>
          ) : plans.length === 0 ? (
            <div
              className="
                flex min-h-[260px]
                items-center justify-center
              "
            >
              <p className="text-sm text-on-surface-variant">
                No subscription plans are currently
                available.
              </p>
            </div>
          ) : (
            <>
              {subscriptionError && (
                <div
                  className="
                    mb-4 rounded-xl
                    border border-outline-variant
                    bg-surface-container-low
                    px-4 py-3
                    text-xs text-on-surface-variant
                  "
                >
                  {subscriptionError}
                </div>
              )}

              <div
                className="
                  grid grid-cols-1 gap-4
                  md:grid-cols-2
                  xl:grid-cols-3
                "
              >
                {plans.map((plan) => {
                  const isCurrent =
                    Boolean(activePlanId) &&
                    activePlanId === plan.id;

                  const features = Array.isArray(
                    plan.features,
                  )
                    ? plan.features
                    : [];

                  return (
                    <div
                      key={plan.id}
                      className={`
                        relative flex flex-col
                        rounded-2xl border
                        p-5 transition-all
                        ${
                          isCurrent
                            ? "border-primary bg-primary/5 shadow-md"
                            : "border-outline-variant/60 bg-surface hover:border-primary/30 hover:shadow-md"
                        }
                      `}
                    >
                      {isCurrent && (
                        <span
                          className="
                            absolute right-4 top-4
                            rounded-full bg-primary
                            px-2.5 py-1
                            text-[9px] font-bold
                            uppercase tracking-wide
                            text-white
                          "
                        >
                          Current
                        </span>
                      )}

                      <div className="pr-14">
                        <h3 className="text-lg font-bold text-on-surface">
                          {plan.name}
                        </h3>

                        {plan.description && (
                          <p
                            className="
                              mt-1 text-xs leading-5
                              text-on-surface-variant
                            "
                          >
                            {plan.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-5">
                        <span className="text-2xl font-extrabold text-primary">
                          {formatPrice(
                            plan.price,
                            plan.currency,
                          )}
                        </span>

                        {plan.duration && (
                          <span className="ml-1 text-xs text-on-surface-variant">
                            / {plan.duration}
                          </span>
                        )}
                      </div>

                      <div
                        className="
                          mt-5 space-y-2
                          border-t border-outline-variant/40
                          pt-4
                        "
                      >
                        {features.length > 0 ? (
                          features
                            .slice(0, 6)
                            .map((feature, index) => (
                              <div
                                key={`${plan.id}-${index}`}
                                className="
                                  flex items-start gap-2
                                  text-xs text-on-surface-variant
                                "
                              >
                                <Check
                                  className="
                                    mt-0.5 h-4 w-4
                                    shrink-0 text-primary
                                  "
                                />

                                <span>{feature}</span>
                              </div>
                            ))
                        ) : (
                          <div
                            className="
                              text-xs
                              text-on-surface-variant
                            "
                          >
                            Subscription access included.
                          </div>
                        )}

                        {typeof plan.properties_limit ===
                          "number" && (
                          <div
                            className="
                              flex items-center
                              justify-between
                              pt-2 text-xs
                            "
                          >
                            <span className="text-on-surface-variant">
                              Properties
                            </span>

                            <span className="font-bold text-on-surface">
                              {plan.properties_limit}
                            </span>
                          </div>
                        )}

                        {typeof plan.media_uploads ===
                          "number" && (
                          <div
                            className="
                              flex items-center
                              justify-between
                              text-xs
                            "
                          >
                            <span className="text-on-surface-variant">
                              Media uploads
                            </span>

                            <span className="font-bold text-on-surface">
                              {plan.media_uploads}
                            </span>
                          </div>
                        )}

                        {typeof plan.inquiries ===
                          "number" && (
                          <div
                            className="
                              flex items-center
                              justify-between
                              text-xs
                            "
                          >
                            <span className="text-on-surface-variant">
                              Inquiries
                            </span>

                            <span className="font-bold text-on-surface">
                              {plan.inquiries}
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() =>
                          handleSubscribe(plan)
                        }
                        className={`
                          mt-5 w-full rounded-xl
                          px-4 py-3 text-sm font-bold
                          transition-all
                          ${
                            isCurrent
                              ? "cursor-default bg-surface-container-high text-on-surface-variant"
                              : "bg-primary text-white hover:brightness-110 active:scale-[0.98]"
                          }
                        `}
                      >
                        {isCurrent
                          ? "Current Plan"
                          : "Choose Plan"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div
          className="
            flex shrink-0
            flex-col gap-2
            border-t border-outline-variant/50
            bg-surface-container-low
            px-5 py-3
            sm:flex-row
            sm:items-center
            sm:justify-between
            sm:px-7
          "
        >
          <p className="text-[10px] leading-4 text-on-surface-variant">
            You can close this window at any time.
          </p>

          <button
            type="button"
            onClick={closePopup}
            className="
              shrink-0 rounded-lg
              px-3 py-2
              text-xs font-bold
              text-on-surface-variant
              transition
              hover:bg-surface-container
              hover:text-on-surface
            "
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPopup;
