import type { ReactNode } from "react";
import { Activity } from "lucide-react";

export default function MetricCard({
  icon: Icon,
  iconClassName,
  label,
  value,
  suffix,
  badge,
  badgeClassName,
  progress,
}: {
  icon: typeof Activity;
  iconClassName: string;
  label: string;
  value: string;
  suffix?: string;
  badge: ReactNode;
  badgeClassName: string;
  progress?: number;
}) {
  return (
    <article className="flex min-h-[190px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_rgba(11,77,145,0.04)] sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${iconClassName}`}
        >
          <Icon className="h-6 w-6" strokeWidth={2} />
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClassName}`}
        >
          {badge}
        </span>
      </div>

      <div>
        <p className="mb-1 text-sm font-semibold text-slate-500">
          {label}
        </p>

        <div className="flex items-end gap-3">
          <h3 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-[32px] sm:leading-10">
            {value}
            {suffix && (
              <span className="ml-1 text-sm font-normal tracking-normal text-slate-500">
                {suffix}
              </span>
            )}
          </h3>

          {typeof progress === "number" && (
            <div className="mb-2 hidden min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 sm:block">
              <div
                className="h-2 rounded-full bg-[#0b4d91]"
                style={{
                  width: `${Math.min(100, Math.max(0, progress))}%`,
                }}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
