import {
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";

interface PortfolioMetricCardProps {
  label: string;
  value: string;
  change?: string;
  changeType?: "positive" | "neutral";
  icon: LucideIcon;
}

export default function PortfolioMetricCard({
  label,
  value,
  change,
  changeType = "neutral",
  icon: Icon,
}: PortfolioMetricCardProps) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
          <Icon size={20} strokeWidth={2} />
        </div>

        {change && (
          <span
            className={`flex items-center gap-1 text-xs font-bold ${
              changeType === "positive"
                ? "text-green-600"
                : "text-slate-500"
            }`}
          >
            {change}

            {changeType === "positive" && (
              <ArrowUpRight size={14} />
            )}
          </span>
        )}
      </div>

      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <p className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
        {value}
      </p>
    </div>
  );
}
