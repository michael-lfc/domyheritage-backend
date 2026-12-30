import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../services/api";

interface RentalApplication {
  id: string;
  status?: string;
  listed_price?: number | string;
  currency?: string;
  property?: {
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
  };
  paid_at?: string | null;
}

interface PaymentResult {
  status?: string;
  transaction?: { status?: string };
  refund_status?: string;
  reference?: string;
  message?: string;
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
  authorization_url?: string;
  reference?: string;
}

function unwrap<T>(response: ApiResponse<T> | T): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    (response as ApiResponse<T>).data !== undefined
  ) {
    return (response as ApiResponse<T>).data as T;
  }

  return response as T;
}

function formatMoney(value: string | number | undefined, currency = "NGN") {
  const amount = Number(value ?? 0);

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function RentalApplicationPayment() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const applicationId =
    searchParams.get("applicationId") ||
    searchParams.get("application_id") ||
    "";

  const reference =
    searchParams.get("reference") ||
    searchParams.get("trxref") ||
    "";

  const [application, setApplication] = useState<RentalApplication | null>(null);
  const [payment, setPayment] = useState<PaymentResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        if (!applicationId) {
          throw new Error("Rental application ID is missing.");
        }

        const response = await api<ApiResponse<RentalApplication>>(
          `/booking/rental-applications/${encodeURIComponent(applicationId)}`,
        );

        const result = unwrap(response);

        if (!active) return;

        setApplication(result);

        if (reference) {
          const verification = await api<ApiResponse<PaymentResult>>(
            `/payment/verify/${encodeURIComponent(reference)}`,
          );

          if (!active) return;

          setPayment(unwrap(verification));
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load rental payment details.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [applicationId, reference]);

  const initializePayment = async () => {
    if (!applicationId || !application) return;

    if (application.status !== "approved") {
      setError("Only an approved rental application can be paid.");
      return;
    }

    setProcessing(true);
    setError("");

    try {
      const response = await api<ApiResponse<{
        authorization_url?: string;
        reference?: string;
      }>>("/payment/initialize-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "rent_payment",
          rental_application_id: applicationId,
          callback_url: `${window.location.origin}/rental-application-payment?applicationId=${encodeURIComponent(applicationId)}`,
        }),
      });

      const result = unwrap(response) as {
        authorization_url?: string;
        reference?: string;
      };

      const authorizationUrl =
        result?.authorization_url ||
        (response as ApiResponse<unknown>)?.authorization_url;

      if (!authorizationUrl) {
        throw new Error("The payment service did not return a checkout URL.");
      }

      window.location.assign(authorizationUrl);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to initialize payment.",
      );
      setProcessing(false);
    }
  };

  const status =
    payment?.status ||
    payment?.transaction?.status ||
    "";

  const refundStatus = payment?.refund_status;

  const paymentSucceeded =
    status === "in_escrow" || status === "completed";

  const paymentFailed =
    ["failed", "abandoned", "reversed"].includes(status);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f9fc] p-6">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center">
          Loading rental application...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-10">
      <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="mb-6 text-sm font-semibold text-[#00366c] hover:underline"
        >
          ← Dashboard
        </button>

        <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
          Rental application payment
        </p>

        <h1 className="mt-2 text-2xl font-bold text-[#00366c]">
          {application?.property?.property_title ||
            application?.property?.title ||
            "Rental property"}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Application status:{" "}
          <strong className="capitalize">{application?.status || "Unknown"}</strong>
        </p>

        <div className="mt-6 rounded-xl bg-slate-50 p-5">
          <p className="text-sm text-slate-500">Backend-confirmed application price</p>
          <p className="mt-1 text-3xl font-bold text-[#00366c]">
            {formatMoney(application?.listed_price, application?.currency || "NGN")}
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {reference && payment && (
          <div className="mt-5 rounded-xl border border-slate-200 p-4">
            <h2 className="font-bold text-slate-800">Payment verification</h2>
            <p className="mt-2 text-sm">
              Payment status: <strong className="capitalize">{status || "Unknown"}</strong>
            </p>

            {paymentSucceeded && (
              <p className="mt-3 text-sm font-semibold text-green-700">
                Payment verified successfully.
              </p>
            )}

            {status === "pending" && (
              <p className="mt-3 text-sm text-amber-700">
                Payment is still pending verification. Please check again later.
              </p>
            )}

            {paymentFailed && (
              <p className="mt-3 text-sm text-red-700">
                Payment was not completed. You may retry if the application remains approved.
              </p>
            )}

            {status === "disputed" && (
              <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Payment requires reconciliation. Refund status:{" "}
                <strong>{refundStatus || "Not confirmed"}</strong>.
              </div>
            )}

            {status === "refunded" || refundStatus === "processed" ? (
              <p className="mt-3 text-sm font-semibold text-green-700">
                Refund completed and confirmed by the payment service.
              </p>
            ) : refundStatus ? (
              <p className="mt-3 text-sm text-amber-700">
                Refund status: {refundStatus}. This does not yet confirm a completed refund.
              </p>
            ) : null}
          </div>
        )}

        {application?.status === "approved" && !reference && (
          <button
            type="button"
            onClick={() => void initializePayment()}
            disabled={processing}
            className="mt-6 w-full rounded-xl bg-[#00366c] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:opacity-50"
          >
            {processing ? "Connecting to payment..." : "Pay approved rental amount"}
          </button>
        )}

        {application?.status === "payment_pending" && !reference && (
          <div className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            This application already has a pending payment. Do not start another payment.
            Return with the existing Paystack reference to verify its status.
          </div>
        )}

        {application?.status !== "approved" &&
          application?.status !== "payment_pending" && (
            <p className="mt-6 rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
              Payment is available only after the landlord approves your application.
            </p>
          )}
      </section>
    </main>
  );
}
