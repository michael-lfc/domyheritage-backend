import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
} from "lucide-react";
import type { AlertItem } from "../types";

export default function CriticalAlerts({
  alerts,
  onUpdatePropertyStatus,
  onViewVerification,
  onReviewVerification,
}: {
  alerts: AlertItem[];
  onUpdatePropertyStatus: (
    propertyId: string,
    status: "approved" | "rejected",
  ) => Promise<void>;
  onViewVerification: (
    documentId: string,
  ) => Promise<void>;
  onReviewVerification: (
    documentId: string,
    action: "approve" | "reject",
  ) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);

  const visibleAlerts = expanded ? alerts : alerts.slice(0, 3);

  return (
    <section className="flex min-h-[500px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(11,77,145,0.04)]">
      <div className="border-b border-slate-200 p-5 sm:p-6">
        <h2 className="flex items-start gap-2 text-lg font-bold leading-6 text-[#00366c] sm:text-xl">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>Critical Verification Alerts</span>
        </h2>

        <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
          Pending property and document verification operations
          requiring oversight.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {visibleAlerts.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {visibleAlerts.map((alert) => (
              <li
                key={`${alert.source}-${alert.id}`}
                className="group rounded-xl p-4 transition-colors hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-800">
                      {alert.property}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {alert.reference}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold capitalize text-amber-700">
                    {alert.status}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    {alert.age}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/admin/verification-workflow"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0b4d91] transition-transform group-hover:translate-x-1"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    {alert.source === "property" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdatePropertyStatus(
                              alert.id,
                              "approved",
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          Approve
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void onUpdatePropertyStatus(
                              alert.id,
                              "rejected",
                            )
                          }
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {alert.source === "verification" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onViewVerification(alert.id)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0b4d91]/25 bg-white px-3 py-2 text-xs font-bold text-[#0b4d91] transition hover:bg-[#0b4d91]/5"
                          title="Open the protected identity document"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Document
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void onReviewVerification(
                              alert.id,
                              "approve",
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          Approve KYC
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void onReviewVerification(
                              alert.id,
                              "reject",
                            )
                          }
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
                        >
                          Reject KYC
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex h-full min-h-[280px] items-center justify-center p-6 text-center">
            <div>
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />

              <p className="mt-3 text-sm font-bold text-slate-700">
                No pending verification alerts.
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Current verification queues are clear.
              </p>
            </div>
          </div>
        )}
      </div>

      {alerts.length > 3 && (
        <div className="border-t border-slate-200 bg-[#f7f9fc] p-4 text-center">
          <button
            type="button"
            onClick={() =>
              setExpanded((current) => !current)
            }
            className="text-sm font-bold text-[#0b4d91] hover:underline"
          >
            {expanded
              ? "Show Fewer Alerts"
              : `View All Alerts (${alerts.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
