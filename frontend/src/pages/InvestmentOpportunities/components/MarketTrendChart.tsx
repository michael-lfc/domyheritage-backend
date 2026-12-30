import type { MarketDataPoint } from "../types";

interface MarketTrendChartProps {
  data: MarketDataPoint[];
}

export default function MarketTrendChart({
  data,
}: MarketTrendChartProps) {
  if (!data.length) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
        No market data available.
      </div>
    );
  }

  const maximum = Math.max(
    1,
    ...data.map((point) => Number(point.value) || 0),
  );

  return (
    <div className="flex min-h-[220px] flex-1 flex-col justify-end">
      <div className="flex h-44 items-end gap-2">
        {data.map((point, index) => {
          const numericValue = Number(point.value) || 0;

          const height = Math.min(
            100,
            Math.max(4, (numericValue / maximum) * 100),
          );

          const isLatest = index === data.length - 1;

          return (
            <div
              key={`${point.label}-${index}`}
              className="group flex h-full flex-1 items-end"
            >
              <div
                className={[
                  "w-full rounded-t-md transition-all duration-300",
                  isLatest
                    ? "bg-gradient-to-b from-[#D4A017] to-[#B8860B]"
                    : "bg-[#00366c]/10 group-hover:bg-[#00366c]/20",
                ].join(" ")}
                style={{ height: `${height}%` }}
                title={`${point.label}: ${numericValue}`}
                role="img"
                aria-label={`${point.label}: ${numericValue}`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex justify-between gap-2 px-1 text-[10px] font-medium text-slate-400">
        {data.map((point, index) => (
          <span
            key={`${point.label}-label-${index}`}
            className="min-w-0 flex-1 truncate text-center"
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}
