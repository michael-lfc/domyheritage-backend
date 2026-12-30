import {
  CheckCircle2,
  ChevronRight,
  MapPin,
  Clock3,
} from "lucide-react";

import type { LoginActivity } from "../types";

type Props = {
  activity: LoginActivity;
  onClick?: (activity: LoginActivity) => void;
};

export default function LoginActivityCard({
  activity,
  onClick,
}: Props) {
  const Icon = activity.icon;

  return (
    <button
      type="button"
      onClick={() => onClick?.(activity)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-7 w-7" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-label-lg font-semibold text-on-surface">
              {activity.device}
            </h3>

            {activity.current && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Current
              </span>
            )}
          </div>

          <p className="mt-1 text-body-sm text-on-surface-variant">
            {activity.browser}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {activity.location}
            </span>

            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-4 w-4" />
              {activity.time}
            </span>
          </div>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-outline transition-colors group-hover:text-primary" />
    </button>
  );
}
