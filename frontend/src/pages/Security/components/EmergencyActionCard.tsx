import {
  AlertTriangle,
  ChevronRight,
} from "lucide-react";

import type { EmergencyAction } from "../types";

type Props = {
  action: EmergencyAction;
  onClick?: (action: EmergencyAction) => void;
};

export default function EmergencyActionCard({
  action,
  onClick,
}: Props) {
  const Icon = action.icon;

  const iconClasses = action.destructive
    ? "bg-error-container text-on-error-container"
    : "bg-primary-container text-on-primary-container";

  const badgeClasses = action.destructive
    ? "bg-error text-on-error"
    : "bg-primary text-on-primary";

  return (
    <button
      type="button"
      onClick={() => onClick?.(action)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${iconClasses}`}
        >
          <Icon className="h-7 w-7" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-label-lg font-semibold text-on-surface">
              {action.title}
            </h3>

            {action.destructive && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium ${badgeClasses}`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Critical
              </span>
            )}
          </div>

          <p className="mt-2 text-body-sm text-on-surface-variant">
            {action.description}
          </p>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-outline transition-colors group-hover:text-primary" />
    </button>
  );
}
