import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ShieldAlert,
} from "lucide-react";

import type { SecurityEvent } from "../types";

type Props = {
  event: SecurityEvent;
  onClick?: (event: SecurityEvent) => void;
};

export default function SecurityEventCard({
  event,
  onClick,
}: Props) {
  const Icon = event.icon;

  const severityClasses =
    event.severity === "Excellent"
      ? {
          icon: "bg-emerald-100 text-emerald-700",
          badge: "bg-emerald-100 text-emerald-700",
          indicator: CheckCircle2,
        }
      : event.severity === "Good"
      ? {
          icon: "bg-primary/10 text-primary",
          badge: "bg-primary/10 text-primary",
          indicator: ShieldAlert,
        }
      : event.severity === "Warning"
      ? {
          icon: "bg-amber-100 text-amber-700",
          badge: "bg-amber-100 text-amber-700",
          indicator: AlertTriangle,
        }
      : {
          icon: "bg-red-100 text-red-700",
          badge: "bg-red-100 text-red-700",
          indicator: AlertTriangle,
        };

  const Indicator = severityClasses.indicator;

  return (
    <button
      type="button"
      onClick={() => onClick?.(event)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="flex min-w-0 items-start gap-4">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${severityClasses.icon}`}
        >
          <Icon className="h-7 w-7" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-label-lg font-semibold text-on-surface">
              {event.title}
            </h3>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium ${severityClasses.badge}`}
            >
              <Indicator className="h-3.5 w-3.5" />
              {event.severity}
            </span>
          </div>

          <p className="mt-2 text-body-sm text-on-surface-variant">
            {event.description}
          </p>

          <div className="mt-3 inline-flex items-center gap-1 text-[10px] text-on-surface-variant">
            <Clock3 className="h-4 w-4" />
            {event.time}
          </div>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-outline transition-colors group-hover:text-primary" />
    </button>
  );
}
