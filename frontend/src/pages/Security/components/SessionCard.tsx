import {
  CheckCircle2,
  Clock3,
  MapPin,
  ChevronRight,
} from "lucide-react";

import type { Session } from "../types";

type Props = {
  session: Session;
  onClick?: (session: Session) => void;
};

export default function SessionCard({
  session,
  onClick,
}: Props) {
  const Icon = session.icon;

  const badgeClasses =
    session.status === "Current"
      ? "bg-emerald-100 text-emerald-700"
      : session.status === "Active"
      ? "bg-blue-100 text-blue-700"
      : "bg-red-100 text-red-700";

  return (
    <button
      type="button"
      onClick={() => onClick?.(session)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-7 w-7" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-label-lg font-semibold text-on-surface">
              {session.device}
            </h3>

            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-medium ${badgeClasses}`}
            >
              {session.status}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {session.location}
            </span>

            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-4 w-4" />
              {session.lastSeen}
            </span>
          </div>

          {session.status === "Current" && (
            <div className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              This is your current session
            </div>
          )}
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-outline transition-colors group-hover:text-primary" />
    </button>
  );
}
