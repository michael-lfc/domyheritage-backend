import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Landmark,
  AlertCircle,
  ArrowRight,
  Check,
  ChevronRight,
  Gavel,
  Info,
  LockKeyhole,
  PersonStanding,
  ShieldCheck,
} from "lucide-react";
import api from "../../services/api";

type TimelineStep = {
  title: string;
  date: string;
  completed?: boolean;
  active?: boolean;
};

type EscrowTransaction = {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
    price: string;
  };
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
};

type EscrowResponse = {
  success: boolean;
  data: {
    id: string;
    transaction_id: string;
    status: string;
    released_at: string | null;
    created_at: string;
    transaction: EscrowTransaction;
  };
};

type TransactionResponse = {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  type: string;
  user_id: string;
  property_id: string;
  created_at: string;
  updated_at: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
    price: string;
    images?: {
      id: string;
      url: string;
      is_primary: boolean;
    }[];
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at: string;
    released_at: string | null;
  };
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
};

const timelineSteps: TimelineStep[] = [
  {
    title: "Funds Received",
    date: "Processing",
    completed: true,
  },
  {
    title: "Compliance Clearance",
    date: "Completed",
    completed: true,
  },
  {
    title: "Final Escrow Release",
    date: "Awaiting Final Authorization",
    active: true,
  },
  {
    title: "Distribution Completed",
    date: "Estimated: Next 24 Hours",
  },
];

function useCountUp(target: number, duration = 1800) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frame = 0;
    const startedAt = performance.now();

    const animate = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      setValue(Math.floor(target * eased));

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

function formatCurrency(value: number, currency = "USD") {
  const safeCurrency = currency || "USD";

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${safeCurrency} ${value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

function formatDate(
  value: string | null | undefined,
  fallback = "Not available",
) {
  if (!value) return fallback;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatDateTime(
  value: string | null | undefined,
  fallback = "Processing",
) {
  if (!value) return fallback;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function normalizeStatus(status: string | undefined) {
  return (status || "").toLowerCase().replace(/[\s-]+/g, "_");
}

function DistributionRow({
  item,
  index,
}: {
  item: {
    title: string;
    description: string;
    amount: string;
    status: string;
    icon: typeof Landmark;
    statusClass: string;
  };
  index: number;
}) {
  const Icon = item.icon;

  return (
    <div
      className="group flex flex-col gap-4 p-5 transition-colors hover:bg-[#f2f4f7] sm:p-6 md:flex-row md:items-center md:justify-between"
      style={{
        animation: "funds-disbursement-reveal 0.55s ease-out forwards",
        animationDelay: `${index * 100 + 100}ms`,
        opacity: 0,
      }}
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-[#00366c]">
            {item.title}
          </h4>
          <p className="mt-1 truncate text-xs text-[#424751]">
            {item.description}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 md:flex-col md:items-end md:justify-start">
        <span className="text-lg font-semibold text-[#00366c] sm:text-xl">
          {item.amount}
        </span>

        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${item.statusClass}`}
        >
          {item.status}
        </span>
      </div>
    </div>
  );
}

function Timeline({
  authorized,
  escrowStatus,
  createdAt,
  releasedAt,
}: {
  authorized: boolean;
  escrowStatus: string;
  createdAt: string | null;
  releasedAt: string | null;
}) {
  const status = normalizeStatus(escrowStatus);

  const steps = useMemo(() => {
    if (authorized || status === "released") {
      return [
        {
          title: "Funds Received",
          date: formatDateTime(createdAt, "Completed"),
          completed: true,
        },
        {
          title: "Compliance Clearance",
          date: "Completed",
          completed: true,
        },
        {
          title: "Escrow Released",
          date: releasedAt
            ? formatDateTime(
                releasedAt,
                "Funds released successfully",
              )
            : "Funds are being distributed to recipients.",
          completed: true,
        },
        {
          title: "Distribution Completed",
          date: "Processing",
          active: true,
        },
      ];
    }

    if (
      status === "disputed" ||
      status === "refund_pending" ||
      status === "refunded"
    ) {
      return [
        {
          title: "Funds Received",
          date: formatDateTime(createdAt, "Completed"),
          completed: true,
        },
        {
          title: "Compliance Clearance",
          date: "Completed",
          completed: true,
        },
        {
          title: "Transaction Under Review",
          date: "Dispute raised for administrative review.",
          active: true,
        },
        {
          title: "Distribution Completed",
          date: "Awaiting resolution",
        },
      ];
    }

    return timelineSteps.map((step, index) => {
      if (index === 0) {
        return {
          ...step,
          date: formatDateTime(createdAt, "Completed"),
        };
      }

      return step;
    });
  }, [authorized, createdAt, releasedAt, status]);

  return (
    <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
      <h3 className="mb-7 text-xs font-semibold uppercase tracking-[0.2em] text-[#00366c]">
        Disbursement Timeline
      </h3>

      <div className="relative space-y-7">
        <div className="absolute bottom-4 left-[9px] top-2 w-0.5 bg-[#c2c6d2]" />

        <div
          className={`absolute left-[9px] top-2 w-0.5 bg-[#00366c] transition-all duration-1000 ${
            authorized ? "h-[calc(100%-16px)]" : "h-[42%]"
          }`}
        />

        {steps.map((step, index) => (
          <div
            key={`${step.title}-${index}`}
            className="relative flex gap-4"
          >
            <div
              className={[
                "relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                step.completed
                  ? "bg-[#00366c] text-white"
                  : step.active
                    ? "bg-[#ffc641]"
                    : "bg-[#c2c6d2]",
              ].join(" ")}
            >
              {step.completed ? (
                <Check className="h-3 w-3" strokeWidth={3} />
              ) : step.active ? (
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#715300]" />
              ) : null}
            </div>

            <div
              className={
                step.active ? "" : !step.completed ? "opacity-40" : ""
              }
            >
              <p className="text-sm font-semibold text-[#00366c]">
                {step.title}
              </p>
              <p className="mt-1 text-xs leading-5 text-[#424751]">
                {step.date}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AuthorizationSlider({
  authorized,
  processing,
  onAuthorize,
}: {
  authorized: boolean;
  processing: boolean;
  onAuthorize: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [position, setPosition] = useState(authorized ? 1 : 0);

  useEffect(() => {
    if (authorized) {
      setPosition(1);
    }
  }, [authorized]);

  useEffect(() => {
    if (!dragging) return;

    const handlePointerMove = (event: PointerEvent) => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const handleSize = 56;
      const max = Math.max(rect.width - handleSize - 8, 1);

      const next = Math.max(
        0,
        Math.min((event.clientX - rect.left - 4) / max, 1),
      );

      setPosition(next);

      if (next >= 0.95) {
        setDragging(false);
        setPosition(1);
        onAuthorize();
      }
    };

    const handlePointerUp = () => {
      setDragging(false);
      setPosition((current) => (current >= 0.95 ? 1 : 0));
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [dragging, onAuthorize]);

  return (
    <div
      ref={trackRef}
      className={[
        "relative flex h-16 items-center overflow-hidden rounded-full border bg-[#eceef1] p-1",
        authorized ? "border-emerald-500" : "border-[#c2c6d2]",
      ].join(" ")}
    >
      <div
        className="pointer-events-none absolute inset-y-1 left-1 rounded-full bg-[#ffc641]/30 transition-[width] duration-75"
        style={{
          width: `calc(${position * 100}% - ${position * 8}px)`,
        }}
      />

      <button
        type="button"
        aria-label={
          authorized
            ? "Funds authorized"
            : processing
              ? "Authorizing funds"
              : "Slide to authorize"
        }
        disabled={authorized || processing}
        onPointerDown={(event) => {
          if (!authorized && !processing) {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            setDragging(true);
          }
        }}
        className={[
          "absolute left-1 top-1 z-20 flex h-14 w-14 items-center justify-center rounded-full shadow-md transition-transform",
          authorized
            ? "cursor-default bg-emerald-600 text-white"
            : processing
              ? "cursor-wait bg-[#ffc641] text-[#715300]"
              : "cursor-grab bg-[#ffc641] text-[#715300] active:cursor-grabbing",
        ].join(" ")}
        style={{
          transform: `translateX(calc(${position} * (100% + ${
            Math.max((trackRef.current?.clientWidth ?? 320) - 64, 0)
          }px))`,
        }}
      >
        {authorized ? (
          <Check className="h-5 w-5" strokeWidth={3} />
        ) : processing ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#715300]/30 border-t-[#715300]" />
        ) : (
          <ChevronRight className="h-6 w-6" />
        )}
      </button>

      <span
        className={[
          "pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-16 text-center text-sm font-semibold transition-opacity",
          authorized ? "text-emerald-600" : "text-[#00366c]",
        ].join(" ")}
        style={{
          opacity: authorized ? 1 : Math.max(0.2, 1 - position),
        }}
      >
        {authorized
          ? "AUTHORIZED"
          : processing
            ? "AUTHORIZING..."
            : "SLIDE TO AUTHORIZE"}
      </span>
    </div>
  );
}

export default function FundsDisbursementSummary() {
  const navigate = useNavigate();
  const { id, transactionId } = useParams<{
    id?: string;
    transactionId?: string;
  }>();
  const [searchParams] = useSearchParams();

  const resolvedTransactionId =
    transactionId ||
    id ||
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id");

  const [escrow, setEscrow] = useState<EscrowResponse["data"] | null>(null);
  const [transaction, setTransaction] =
    useState<TransactionResponse | null>(null);

  const [authorized, setAuthorized] = useState(false);
  const [held, setHeld] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showNotice, setShowNotice] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState(
    "Release authorized and processing.",
  );
  const [error, setError] = useState("");

  const transactionData = transaction || escrow?.transaction || null;

  const amount = Number(transactionData?.amount || 0);
  const currency = transactionData?.currency || "USD";

  const totalValue = useCountUp(amount);

  const property = transactionData?.property;

  const escrowStatus = normalizeStatus(escrow?.status);

  const loadData = useCallback(async () => {
    if (!resolvedTransactionId) {
      setLoading(false);
      setError(
        "A transaction ID is required to load this disbursement.",
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [escrowResult, transactionResult] = await Promise.all([
        api<EscrowResponse>(
          `/escrow/${encodeURIComponent(resolvedTransactionId)}`,
        ),
        api<TransactionResponse>(
          `/transaction/${encodeURIComponent(resolvedTransactionId)}`,
        ),
      ]);

      setEscrow(escrowResult.data);
      setTransaction(transactionResult);

      const currentStatus = normalizeStatus(escrowResult.data.status);

      setAuthorized(
        currentStatus === "released" ||
          Boolean(escrowResult.data.released_at),
      );

      setHeld(
        currentStatus === "disputed" ||
          currentStatus === "refund_pending" ||
          currentStatus === "refunding",
      );
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load the disbursement details.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [resolvedTransactionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = useCallback((message: string) => {
    setNoticeMessage(message);
    setShowNotice(true);

    window.setTimeout(() => {
      setShowNotice(false);
    }, 4500);
  }, []);

  const handleAuthorize = useCallback(async () => {
    if (
      authorized ||
      processing ||
      !escrow?.id ||
      held
    ) {
      return;
    }

    setProcessing(true);
    setError("");

    try {
      await api<{
        success: boolean;
        data: {
          message: string;
          payout_reference: string;
        };
      }>(`/escrow/release/${encodeURIComponent(escrow.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          reason: "Buyer confirmed property receipt",
        }),
      });

      setAuthorized(true);
      setEscrow((current) =>
        current
          ? {
              ...current,
              status: "released",
              released_at: new Date().toISOString(),
            }
          : current,
      );

      setNoticeMessage("Release authorized and processing.");
      setShowNotice(true);

      window.setTimeout(() => {
        setShowNotice(false);
      }, 4500);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to authorize the escrow release.";

      setError(message);
      setNoticeMessage(message);
      setShowNotice(true);

      window.setTimeout(() => {
        setShowNotice(false);
      }, 4500);
    } finally {
      setProcessing(false);
    }
  }, [authorized, processing, escrow?.id, held]);

  const handleHold = useCallback(async () => {
    if (!escrow?.id || processing || authorized) {
      return;
    }

    if (held) {
      return;
    }

    setProcessing(true);
    setError("");

    try {
      await api<{
        success: boolean;
        data: {
          message: string;
        };
      }>(`/escrow/dispute/${encodeURIComponent(escrow.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          reason: "Transaction placed on hold for review",
        }),
      });

      setHeld(true);

      setEscrow((current) =>
        current
          ? {
              ...current,
              status: "disputed",
            }
          : current,
      );

      showToast("Transaction placed on hold for review.");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to place the transaction on hold.";

      setError(message);
      setNoticeMessage(message);
      setShowNotice(true);

      window.setTimeout(() => {
        setShowNotice(false);
      }, 4500);
    } finally {
      setProcessing(false);
    }
  }, [escrow?.id, processing, authorized, held, showToast]);

  const distributionItems = useMemo(() => {
    const total = amount;

    const commission = total * 0.025;
    const fees = total * 0.0455882353;
    const seller = Math.max(total - commission - fees, 0);

    const currentStatus = authorized
      ? "Released"
      : held
        ? "On Hold"
        : escrowStatus === "releasing"
          ? "Processing"
          : "Awaiting Release";

    const processingStatus =
      held || escrowStatus === "disputed"
        ? "On Hold"
        : authorized
          ? "Processing"
          : "Processing";

    return [
      {
        title: "Seller Proceeds",
        description: "Wire Transfer: Pending payout",
        amount: formatCurrency(seller, currency),
        status: currentStatus,
        icon: Landmark,
        statusClass: authorized
          ? "bg-emerald-50 text-emerald-700"
          : held
            ? "bg-[#ffc641] text-[#715300]"
            : "bg-[#e6e8eb] text-[#424751]",
      },
      {
        title: "Agent Commission",
        description: "Heritage Prime Realty (2.5%)",
        amount: formatCurrency(commission, currency),
        status: processingStatus,
        icon: PersonStanding,
        statusClass: held
          ? "bg-[#ffc641] text-[#715300]"
          : "bg-[#ffc641] text-[#715300]",
      },
      {
        title: "Escrow Fees & Taxes",
        description: "Includes Stamp Duty & Legal",
        amount: formatCurrency(fees, currency),
        status: processingStatus,
        icon: Gavel,
        statusClass: held
          ? "bg-[#ffc641] text-[#715300]"
          : "bg-[#ffc641] text-[#715300]",
      },
    ];
  }, [
    amount,
    authorized,
    currency,
    escrowStatus,
    held,
  ]);

  const propertyReference =
    property?.id ||
    transaction?.property_id ||
    transaction?.reference ||
    resolvedTransactionId ||
    "N/A";

  const propertyTitle =
    property?.property_title ||
    "Connected Property";

  const propertyLocation = property
    ? `${property.city}, ${property.state}`
    : "";

  const closingDate =
    escrow?.released_at ||
    transaction?.updated_at ||
    transaction?.created_at ||
    escrow?.created_at ||
    null;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] text-[#191c1e]">
      <main className="mx-auto w-full max-w-[1280px] px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-10 lg:py-10 lg:pb-10 xl:px-12">
        <div className="mb-8 sm:mb-10">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#424751]"
          >
            <span>Transactions</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-[#00366c]">
              Funds Disbursement
            </span>
          </nav>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px] lg:leading-[48px]">
                Disbursement Overview
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#424751] sm:text-base">
                Managing closing distributions for Property Ref:{" "}
                <span className="font-semibold text-[#00366c]">
                  #{propertyReference}
                </span>
              </p>
            </div>

            {authorized && (
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <Check className="h-4 w-4" />
                Release Authorized
              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="mb-6 rounded-[20px] border border-[#c2c6d2] bg-white p-5 text-sm font-medium text-[#00366c] shadow-sm">
            Loading disbursement details...
          </div>
        )}

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-[20px] border border-red-200 bg-red-50 p-5 text-sm text-red-700 shadow-sm">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">Unable to load this disbursement</p>
              <p className="mt-1 leading-6">{error}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-6">
          <section className="flex min-w-0 flex-col gap-6 lg:col-span-8">
            <div className="relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#00366c]/5" />

              <div className="relative z-10">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#424751]">
                  Total Transaction Value
                </span>

                <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <span className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                    {formatCurrency(totalValue, currency)}
                  </span>

                  <span className="w-fit rounded-full bg-[#ffc641]/30 px-3 py-1 text-xs font-semibold text-[#795900]">
                    Investment Grade
                  </span>
                </div>

                <div className="mt-7 grid grid-cols-1 gap-5 border-t border-[#c2c6d2] pt-5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-xs font-medium text-[#424751]">
                      Release Status
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#00366c]">
                      <span
                        className={[
                          "h-2 w-2 rounded-full",
                          authorized
                            ? "bg-emerald-500"
                            : held
                              ? "bg-[#795900]"
                              : "animate-pulse bg-[#795900]",
                        ].join(" ")}
                      />
                      {authorized
                        ? "Authorized"
                        : held
                          ? "On Hold"
                          : "Pending Authorization"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#424751]">
                      Escrow Provider
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      Heritage Global Trust
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#424751]">
                      Closing Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {formatDate(closingDate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#424751]">
                      Currency
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#00366c]">
                      {currency}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white">
              <div className="flex flex-col gap-3 border-b border-[#c2c6d2] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <h2 className="text-xl font-semibold text-[#00366c]">
                  Distribution Breakdown
                </h2>

                <button
                  type="button"
                  onClick={() => navigate("/transactions")}
                  className="flex w-fit items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
                >
                  View Ledger
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y divide-[#c2c6d2]">
                {distributionItems.map((item, index) => (
                  <DistributionRow
                    key={item.title}
                    item={item}
                    index={index}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-[20px] bg-[#00366c] p-5 text-white sm:flex-row sm:items-center sm:p-6">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10 sm:h-16 sm:w-16">
                <ShieldCheck className="h-7 w-7 animate-pulse sm:h-8 sm:w-8" />
              </div>

              <div>
                <h3 className="text-lg font-semibold sm:text-xl">
                  Secure Multi-Sig Verification
                </h3>
                <p className="mt-1 text-sm leading-6 text-[#99c0ff]">
                  This disbursement requires 2 of 3 authorizations.{" "}
                  {authorized ? "3/3" : "1/3"} verified. Multi-sig
                  verification is {authorized ? "complete" : "active"}.
                </p>
              </div>
            </div>
          </section>

          <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
            <Timeline
              authorized={authorized}
              escrowStatus={escrow?.status || ""}
              createdAt={
                escrow?.created_at ||
                transaction?.created_at ||
                null
              }
              releasedAt={escrow?.released_at || null}
            />

            <div className="flex flex-col gap-5 rounded-[20px] border border-[#00366c]/10 bg-[#e6e8eb] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />
                <p className="text-xs leading-5 text-[#00366c]">
                  Please verify all recipient details before authorizing final
                  release.
                </p>
              </div>

              <AuthorizationSlider
                authorized={authorized}
                processing={processing}
                onAuthorize={() => {
                  void handleAuthorize();
                }}
              />

              <button
                type="button"
                disabled={processing || authorized || held}
                onClick={() => {
                  void handleHold();
                }}
                className={[
                  "w-full rounded-xl border px-4 py-3.5 text-sm font-semibold transition-colors",
                  held
                    ? "border-[#795900] bg-[#ffc641]/20 text-[#795900]"
                    : authorized
                      ? "cursor-not-allowed border-[#c2c6d2] bg-[#e6e8eb] text-[#8a8f99]"
                      : "border-[#00366c] bg-transparent text-[#00366c] hover:bg-[#00366c]/5",
                ].join(" ")}
              >
                {held ? "Transaction On Hold" : "Hold Transaction"}
              </button>

              {held && (
                <div className="flex items-start gap-2 rounded-xl bg-[#ffc641]/20 p-3 text-xs leading-5 text-[#715300]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  This transaction is currently marked for review and hold.
                </div>
              )}
            </div>

            <div className="group relative min-h-[210px] overflow-hidden rounded-[20px] bg-[#00366c]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(153,192,255,0.35),transparent_38%),linear-gradient(135deg,#00366c,#0b4d91)]" />

              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full border border-white/10" />
              <div className="absolute -bottom-16 -left-12 h-44 w-44 rounded-full border border-white/10" />

              <div className="relative flex min-h-[210px] flex-col justify-end p-5 text-white sm:p-6">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d5e3ff]">
                  Connected Asset
                </span>

                <h3 className="mt-1 text-base font-semibold sm:text-lg">
                  {propertyTitle}
                </h3>

                {propertyLocation && (
                  <p className="mt-1 text-xs text-[#d5e3ff]">
                    {propertyLocation}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-2 text-xs text-[#d5e3ff]">
                  <LockKeyhole className="h-4 w-4" />
                  Secured through escrow
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {showNotice && (
        <div className="fixed right-4 top-20 z-[100] w-[calc(100%-2rem)] max-w-sm animate-[funds-disbursement-toast_0.35s_ease-out] rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="h-5 w-5" strokeWidth={3} />
            </div>

            <div>
              <p className="text-sm font-semibold text-[#00366c]">
                {error ? "Request Failed" : "Success"}
              </p>

              <p className="mt-1 text-xs leading-5 text-[#424751]">
                {noticeMessage}
              </p>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes funds-disbursement-reveal {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes funds-disbursement-toast {
          from {
            opacity: 0;
            transform: translateX(30px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}
