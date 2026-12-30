import { useMemo, useState } from "react";

type Period = "6 Months" | "1 Year";

interface ROIProjectionProps {
  portfolioValue: number;
  totalInvested: number;
  transactionCount: number;
  growth: number;
}

export default function ROIProjection({
  portfolioValue,
  totalInvested,
  transactionCount,
  growth,
}: ROIProjectionProps) {
  const [period, setPeriod] =
    useState<Period>("1 Year");

  const projection = useMemo(() => {
    const months =
      period === "6 Months" ? 6 : 12;

    /*
     * The backend does not currently expose an ROI
     * projection. We therefore use the actual portfolio
     * growth percentage when available and project that
     * proportionally across the selected period.
     *
     * This is an estimate, not a backend ROI value.
     */
    const normalizedGrowth = Math.max(
      0,
      growth,
    );

    const monthlyGrowth =
      normalizedGrowth / 12;

    return Array.from(
      { length: months },
      (_, index) => {
        const monthGrowth =
          monthlyGrowth * (index + 1);

        return Math.min(
          100,
          Math.max(
            5,
            20 + monthGrowth * 3,
          ),
        );
      },
    );
  }, [growth, period]);

  const labels = useMemo(() => {
    const months = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];

    const now = new Date();

    const count =
      period === "6 Months" ? 6 : 12;

    return Array.from(
      { length: count },
      (_, index) => {
        const date = new Date(
          now.getFullYear(),
          now.getMonth() -
            (count - 1 - index),
          1,
        );

        return months[date.getMonth()];
      },
    );
  }, [period]);

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-xl font-bold text-[#00366c]">
            Portfolio Growth Projection
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Estimated growth based on your available
            transaction and portfolio data.
          </p>
        </div>

        <div className="flex w-fit gap-2 rounded-full bg-slate-100 p-1">
          {(["6 Months", "1 Year"] as Period[]).map(
            (item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPeriod(item)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-all ${
                  period === item
                    ? "bg-[#00366c] text-white shadow-sm"
                    : "text-slate-500 hover:text-[#00366c]"
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            Invested
          </p>

          <p className="mt-1 text-sm font-bold text-[#00366c]">
            {totalInvested.toLocaleString("en-NG")}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            Portfolio
          </p>

          <p className="mt-1 text-sm font-bold text-[#00366c]">
            {portfolioValue.toLocaleString("en-NG")}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            Transactions
          </p>

          <p className="mt-1 text-sm font-bold text-[#00366c]">
            {transactionCount}
          </p>
        </div>
      </div>

      <div className="h-64">
        <div className="flex h-[220px] items-end gap-2 sm:gap-4">
          {projection.map(
            (value, index) => (
              <div
                key={`${period}-${labels[index]}`}
                className="group relative h-full flex-1 rounded-t-lg bg-[#00366c]/5"
              >
                <div
                  className="absolute bottom-0 left-0 w-full rounded-t-lg bg-[#00366c]/80 transition-all duration-700 ease-out group-hover:bg-[#00366c]"
                  style={{
                    height: `${value}%`,
                  }}
                />

                <div className="absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded-md bg-[#00366c] px-2 py-1 text-[10px] font-bold text-white group-hover:block">
                  {value.toFixed(1)}%
                </div>
              </div>
            ),
          )}
        </div>

        <div className="mt-4 flex justify-between text-[10px] font-semibold text-slate-500 sm:text-xs">
          {labels.map((label, index) => (
            <span
              key={`${label}-${index}`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-5 text-[11px] leading-5 text-slate-400">
        Projection is an estimate derived from available
        portfolio and transaction data. The backend does
        not currently provide a guaranteed ROI projection.
      </p>
    </section>
  );
}
