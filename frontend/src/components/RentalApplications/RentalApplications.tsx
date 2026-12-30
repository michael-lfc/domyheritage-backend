import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface RentalApplication {
  id: string;
  property_id?: string;
  applicant_id?: string;
  landlord_id?: string;
  negotiation_id?: string;
  listed_price?: number | string;
  currency?: string;
  status?: string;
  rejection_reason?: string;
  paid_at?: string | null;
  property?: {
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
  };
  applicant?: {
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
}

function extractApplications(value: unknown): RentalApplication[] {
  if (Array.isArray(value)) return value as RentalApplication[];

  if (!value || typeof value !== "object") return [];

  const object = value as Record<string, unknown>;

  if (Array.isArray(object.data)) {
    return object.data as RentalApplication[];
  }

  if (object.data && typeof object.data === "object") {
    return extractApplications(object.data);
  }

  return [];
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

export default function RentalApplications({
  role,
}: {
  role: "tenant" | "landlord";
}) {
  const navigate = useNavigate();

  const [applications, setApplications] = useState<RentalApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState("");
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const endpoint =
        role === "landlord"
          ? "/booking/landlord/rental-applications"
          : "/booking/my-rental-applications";

      const response = await api<ApiResponse<unknown>>(endpoint);
      setApplications(extractApplications(response));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load rental applications.",
      );
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const decideApplication = async (
    applicationId: string,
    decision: "approved" | "rejected",
  ) => {
    setProcessingId(applicationId);
    setError("");

    try {
      const reason = rejectionReasons[applicationId]?.trim();

      if (decision === "rejected" && reason && reason.length > 500) {
        throw new Error("Rejection reason must not exceed 500 characters.");
      }

      await api(
        `/booking/rental-applications/${encodeURIComponent(applicationId)}/decision`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            decision === "approved"
              ? { decision: "approved" }
              : {
                  decision: "rejected",
                  ...(reason ? { rejection_reason: reason } : {}),
                },
          ),
        },
      );

      await loadApplications();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update rental application.",
      );
    } finally {
      setProcessingId("");
    }
  };

  return (
    <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
            Rental management
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#00366c]">
            {role === "landlord" ? "Rental applications received" : "My rental applications"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {role === "landlord"
              ? "Review applications and make approval decisions."
              : "Track application decisions and pay approved rental applications."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadApplications()}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Loading rental applications...
        </p>
      ) : applications.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          No rental applications to display.
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {applications.map((application) => {
            const propertyName =
              application.property?.property_title ||
              application.property?.title ||
              "Rental property";

            const applicantName = [
              application.applicant?.first_name,
              application.applicant?.last_name,
            ].filter(Boolean).join(" ");

            return (
              <article
                key={application.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{propertyName}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {application.property?.address || application.property?.city || ""}
                    </p>
                    {role === "landlord" && (
                      <p className="mt-2 text-sm text-slate-600">
                        Applicant: {applicantName || application.applicant?.email || "Applicant"}
                      </p>
                    )}
                  </div>

                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold capitalize text-slate-700">
                    {(application.status || "unknown").replace(/_/g, " ")}
                  </span>
                </div>

                <p className="mt-3 text-lg font-bold text-[#00366c]">
                  {formatMoney(application.listed_price, application.currency || "NGN")}
                </p>

                {application.rejection_reason && (
                  <p className="mt-2 text-sm text-red-700">
                    Reason: {application.rejection_reason}
                  </p>
                )}

                {role === "landlord" && application.status === "pending" && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-slate-700">
                      Rejection reason (optional)
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={rejectionReasons[application.id] || ""}
                        onChange={(event) =>
                          setRejectionReasons((current) => ({
                            ...current,
                            [application.id]: event.target.value,
                          }))
                        }
                        placeholder="Enter a reason if rejecting..."
                        className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
                      />
                    </label>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={processingId === application.id}
                        onClick={() => void decideApplication(application.id, "approved")}
                        className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Approve application
                      </button>

                      <button
                        type="button"
                        disabled={processingId === application.id}
                        onClick={() => void decideApplication(application.id, "rejected")}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                      >
                        Reject application
                      </button>
                    </div>
                  </div>
                )}

                {role === "tenant" && application.status === "approved" && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/rental-application-payment?applicationId=${encodeURIComponent(application.id)}`,
                      )
                    }
                    className="mt-4 rounded-lg bg-[#00366c] px-5 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
                  >
                    Pay approved rent
                  </button>
                )}

                {role === "tenant" && application.status === "payment_pending" && (
                  <p className="mt-3 text-sm text-amber-700">
                    Payment is pending. Verify the existing Paystack reference rather than starting another payment.
                  </p>
                )}

                {role === "tenant" && application.status === "rejected" && (
                  <p className="mt-3 text-sm text-red-700">
                    This application was rejected.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
