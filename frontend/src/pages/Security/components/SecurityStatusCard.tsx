import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronRight,
} from "lucide-react";

import type { SecurityStatusItem } from "../types";

type Props = {
  item: SecurityStatusItem;
  onClick?: (item: SecurityStatusItem) => void;
};

export default function SecurityStatusCard({
  item,
  onClick,
}: Props) {
  const Icon =
    item.status === "secure"
      ? CheckCircle2
      : item.status === "warning"
      ? AlertTriangle
      : XCircle;

  const iconClasses =
    item.status === "secure"
      ? "bg-emerald-100 text-emerald-600"
      : item.status === "warning"
      ? "bg-amber-100 text-amber-600"
      : "bg-red-100 text-red-600";

  const badgeClasses =
    item.status === "secure"
      ? "bg-emerald-100 text-emerald-700"
      : item.status === "warning"
      ? "bg-amber-100 text-amber-700"
      : "bg-red-100 text-red-700";

  return (
    <button
      type="button"
      onClick={() => onClick?.(item)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl ${iconClasses}`}
        >
          <Icon className="h-7 w-7" />
        </div>

        <div>
          <h3 className="text-[11px] font-semibold text-on-surface">
            {item.title}
          </h3>

          <p className="mt-1 text-xs text-on-surface-variant">
            {item.description}
          </p>

          <span
            className={`mt-3 inline-flex rounded-full px-3 py-1 text-[10px] font-semibold ${badgeClasses}`}
          >
            {item.label}
          </span>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 text-outline transition group-hover:text-primary" />
    </button>
  );
}
